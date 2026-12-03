import io
import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook

from app.main import app
from app.db import Base, engine
from app.demo import samples


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app, base_url="http://testserver/api/v1/") as c:
        yield c


def sample():
    return next(samples()).model_dump(mode="json")


def test_catalog(client):
    p = sample()
    created = client.post("products", json=p)
    assert created.status_code == 201
    path = "products/" + str(created.json()["id"])
    assert client.get(path).json()["result"]["profit"] == "150.00"
    assert client.post("products", json=p).status_code == 409
    assert (
        client.put(path, json=p | {"product_cost": 250}).json()["result"]["profit"]
        == "100.00"
    )
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404


def test_marketplaces(client):
    p = sample()
    client.post("products", json=p)
    m = client.get("marketplaces").json()[0]
    key = m.pop("id")
    assert (
        client.put(f"marketplaces/{key}", json=m | {"commission_rate": 60}).status_code
        == 200
    )
    assert client.get("products").json()[0]["commission_rate"] == "15"
    q = {
        k: v
        for k, v in p.items()
        if k not in ("sku", "product_name", "marketplace", "category")
    }
    rows = client.post("marketplaces/compare", json=q).json()
    assert rows[-1]["marketplace"] == m["name"]
    assert (
        client.post("marketplaces/compare", json=q | {"currency": "USD"}).json() == []
    )
    sim = client.post(
        "calculations/discount",
        json={"baseline": q, "scenario": q | {"discount_rate": 10}},
    ).json()
    assert (
        sim["result"]["profit"] == "107.50" and sim["curve"][-1]["discount_rate"] == 100
    )


@pytest.mark.parametrize("fmt", ["csv", "xlsx"])
def test_import_export(client, fmt):
    content = client.get(
        "exports/products", params={"kind": "template", "format": fmt}
    ).content
    rows = client.post(
        "imports/preview", files={"file": ("sample." + fmt, content)}
    ).json()["rows"]
    assert rows[0]["error"] is None
    body = {"rows": [rows[0]["data"]], "duplicates": "skip"}
    assert client.post("imports/confirm", json=body).json()["added"] == 1
    assert client.post("imports/confirm", json=body).json()["skipped"] == 1
    assert (
        client.post("imports/confirm", json=body | {"duplicates": "replace"}).json()[
            "replaced"
        ]
        == 1
    )


def test_import_errors(client):
    assert (
        client.post(
            "imports/preview", files={"file": ("bad.csv", b"sku,name\na,b")}
        ).status_code
        == 422
    )
    b = {
        "rows": [sample(), sample() | {"sku": "second", "product_cost": -2}],
        "duplicates": "skip",
    }
    assert client.post("imports/confirm", json=b).status_code == 422
    assert client.get("products").json() == []


def test_demo_currency(client):
    assert client.post("demo").status_code == 201
    assert client.post("demo").status_code == 409
    p = sample() | {"sku": "REAL", "product_name": "=SUM(A1)", "currency": "EUR"}
    client.post("products", json=p)
    assert client.get("analytics/summary?currency=EUR").json()["count"] == 1
    assert client.delete("demo").json()["removed"] == 6
    assert len(client.get("products").json()) == 1
    assert "'=SUM" in client.get("exports/products?currency=EUR").text
    wb = load_workbook(
        io.BytesIO(client.get("exports/products?currency=EUR&format=xlsx").content)
    )
    assert wb.active["B2"].value == "'=SUM(A1)"


def test_local_origin(client):
    assert (
        client.post("demo", headers={"origin": "https://example.org"}).status_code
        == 403
    )


def test_price_curve(client):
    rows = client.post(
        "calculations/price-curve",
        json={"selling_price": "500", "product_cost": "250", "commission_rate": "20"},
    ).json()
    assert {"selling_price": "312.50", "profit": "0.00"} in rows
    assert {"selling_price": "500.00", "profit": "150.00"} in rows
