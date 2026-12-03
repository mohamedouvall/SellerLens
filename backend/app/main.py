from collections import Counter
from contextlib import asynccontextmanager
from decimal import Decimal as D
from pathlib import Path
from typing import Literal
from xml.etree.ElementTree import ParseError
import csv
from zipfile import BadZipFile

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from openpyxl.utils.exceptions import InvalidFileException
from pydantic import Field, ValidationError
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .db import Base, Item, Market, Preference, Session, engine
from .demo import NAMES, samples
from .domain import (
    Currency,
    Fees,
    Model,
    Product,
    Profile,
    Quote,
    Settings,
    calculate,
    money,
)
from .files import FIELDS, LABELS, MAX_BYTES, MAX_ROWS, normalize, parse_file, report


@asynccontextmanager
async def lifespan(_):
    Base.metadata.create_all(engine)
    with Session.begin() as db:
        if not db.get(Preference, 1):
            db.add(Preference(id=1, data=Settings().model_dump(mode="json")))
        for name in NAMES:
            if not db.scalar(select(Market).where(Market.name == name)):
                db.add(
                    Market(name=name, data=Profile(name=name).model_dump(mode="json"))
                )
    yield


app = FastAPI(title="SellerLens", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)
api = APIRouter(prefix="/api/v1")


@app.middleware("http")
async def local_requests(req: Request, call_next):
    if req.url.path == "/api/v1/imports/preview":
        length = req.headers.get("content-length", "")
        if length.isdigit() and int(length) > MAX_BYTES + 65536:
            return JSONResponse({"detail": "Maximum file size is 2 MiB."}, 413)
    origin = req.headers.get("origin")
    if (
        req.method not in ("GET", "HEAD", "OPTIONS")
        and origin
        and origin
        not in {
            f"{req.url.scheme}://{req.headers['host']}",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        }
    ):
        return JSONResponse({"detail": "Local requests only."}, 403)
    return await call_next(req)


def database():
    with Session() as db:
        yield db


def commit(db):
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "SKU or marketplace name already exists.") from exc


def get(db, table, key):
    obj = db.get(table, key)
    if obj is None:
        raise HTTPException(404, "Record not found.")
    return obj


def minimum(db):
    return D(db.get(Preference, 1).data["minimum_profit_margin"])


def view(item, threshold):
    return {
        **item.data,
        "id": item.id,
        "demo": item.demo,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
        "result": calculate(Product(**item.data), threshold),
    }


def items(db, currency=None):
    threshold = minimum(db)
    return [
        view(i, threshold)
        for i in db.scalars(select(Item).order_by(Item.id.desc()))
        if currency is None or i.data["currency"] == currency
    ]


def save(db, p, obj=None):
    market = db.scalar(select(Market).where(Market.name == p.marketplace))
    if market is None:
        raise HTTPException(422, f"Unknown marketplace: {p.marketplace}")
    obj = obj or Item()
    obj.sku, obj.marketplace_id, obj.data = p.sku, market.id, p.model_dump(mode="json")
    db.add(obj)
    return obj


@api.get("/health")
def health():
    return {"status": "ok"}


@api.get("/settings")
def settings(db=Depends(database)):
    return db.get(Preference, 1).data


@api.put("/settings")
def set_settings(s: Settings, db=Depends(database)):
    db.get(Preference, 1).data = s.model_dump(mode="json")
    commit(db)
    return s


@api.post("/calculations/profit")
@api.post("/calculations/break-even")
@api.post("/calculations/target-price")
def profit(q: Quote, db=Depends(database)):
    return calculate(q, minimum(db))


class Simulation(Model):
    baseline: Quote
    scenario: Quote


@api.post("/calculations/price-curve")
def price_curve(q: Quote):
    """Keep unit costs and the discount fixed while varying the list price."""
    maximum = D("999999999999.99")
    threshold = calculate(q)["break_even"]
    reference = min(maximum, D(threshold)) if threshold is not None else D(0)
    end = min(maximum, max(q.selling_price, reference, D(1)) * D("1.5"))
    prices = {D(money(end * i / 10)) for i in range(11)} | {q.selling_price, reference}
    return [
        {
            "selling_price": money(price),
            "profit": calculate(q.model_copy(update={"selling_price": price}))[
                "profit"
            ],
        }
        for price in sorted(prices)
    ]


@api.post("/calculations/discount")
def simulate(s: Simulation, db=Depends(database)):
    if s.baseline.currency != s.scenario.currency:
        raise HTTPException(422, "Use one currency per simulation.")
    threshold = minimum(db)
    base = calculate(s.baseline, threshold)
    result = calculate(s.scenario, threshold)
    original = D(base["profit"])
    curve = []
    for rate in sorted(set(range(0, 101, 5)) | {s.scenario.discount_rate}):
        point = s.scenario.model_copy(update={"discount_rate": D(rate)})
        curve.append(
            {"discount_rate": float(rate), "profit": calculate(point)["profit"]}
        )
    return {
        "baseline": base,
        "result": result,
        "curve": curve,
        "reduction": money((original - D(result["profit"])) / original * 100)
        if original > 0
        else None,
    }


@api.get("/products")
def products(currency: Currency | None = None, db=Depends(database)):
    return items(db, currency)


@api.get("/products/{key}")
def product(key: int, db=Depends(database)):
    return view(get(db, Item, key), minimum(db))


@api.post("/products", status_code=201)
def create(p: Product, db=Depends(database)):
    obj = save(db, p)
    commit(db)
    return view(obj, minimum(db))


@api.put("/products/{key}")
def update(key: int, p: Product, db=Depends(database)):
    obj = save(db, p, get(db, Item, key))
    commit(db)
    return view(obj, minimum(db))


@api.delete("/products/{key}", status_code=204)
def remove(key: int, db=Depends(database)):
    db.delete(get(db, Item, key))
    commit(db)
    return Response(status_code=204)


@api.get("/marketplaces")
def markets(db=Depends(database)):
    return [
        {**m.data, "id": m.id} for m in db.scalars(select(Market).order_by(Market.id))
    ]


@api.post("/marketplaces", status_code=201)
def new_market(p: Profile, db=Depends(database)):
    m = Market(name=p.name, data=p.model_dump(mode="json"))
    db.add(m)
    commit(db)
    return {**m.data, "id": m.id}


@api.put("/marketplaces/{key}")
def change_market(key: int, p: Profile, db=Depends(database)):
    m = get(db, Market, key)
    if m.name != p.name:
        raise HTTPException(422, "Existing profile names are permanent.")
    m.data = p.model_dump(mode="json")
    commit(db)
    return m.data


def comparison(q, db):
    rows = []
    for m in markets(db):
        if m["currency"] == q.currency:
            effective = q.model_copy(
                update=Fees(**{k: m[k] for k in Fees.model_fields}).model_dump()
            )
            rows.append(
                dict(
                    marketplace=m["name"],
                    selling_price=money(q.selling_price),
                    currency=q.currency,
                    **calculate(effective, minimum(db)),
                )
            )
    return sorted(rows, key=lambda r: D(r["profit"]), reverse=True)


@api.post("/marketplaces/compare")
def compare(q: Quote, db=Depends(database)):
    return comparison(q, db)


@api.post("/demo", status_code=201)
def demo(db=Depends(database)):
    if db.scalar(select(Item.id).limit(1)):
        raise HTTPException(409, "Load examples into an empty catalog.")
    for p in samples():
        save(db, p).demo = True
    commit(db)
    return {"count": 6}


@api.delete("/demo")
def reset(db=Depends(database)):
    result = db.execute(delete(Item).where(Item.demo.is_(True)))
    commit(db)
    return {"removed": result.rowcount}


@api.get("/analytics/summary")
def summary(currency: Currency = "TRY", db=Depends(database)):
    rows = items(db, currency)
    margins = [
        D(r["result"]["margin"]) for r in rows if r["result"]["margin"] is not None
    ]
    distribution = Counter(r["result"]["status"] for r in rows)
    costs = Counter()
    for row in rows:
        costs.update({k: D(v) for k, v in row["result"]["breakdown"].items()})
    return dict(
        currency=currency,
        count=len(rows),
        distribution=distribution,
        profitable=distribution["profitable"] + distribution["low"],
        loss=distribution["loss"],
        average_margin=money(sum(margins) / len(margins)) if margins else None,
        mean_costs={k: money(v / len(rows)) for k, v in costs.items()},
    )


@api.post("/imports/preview")
def preview(file: UploadFile, db=Depends(database)):
    try:
        rows = parse_file(file.filename, file.file.read(MAX_BYTES + 1))
    except (
        ValueError,
        csv.Error,
        ParseError,
        BadZipFile,
        InvalidFileException,
        IndexError,
        TypeError,
        OSError,
        KeyError,
    ) as exc:
        raise HTTPException(422, str(exc)) from exc
    known = {s.lower() for s in db.scalars(select(Item.sku))}
    profiles = set(db.scalars(select(Market.name)))
    for row in rows:
        sku = str(row["data"].get("sku", "")).lower()
        row["duplicate"] = sku in known
        known.add(sku)
        if row["data"].get("marketplace") not in profiles:
            row["error"] = row["error"] or "Unknown marketplace"
        if not row["error"]:
            row["result"] = calculate(Product(**row["data"]), minimum(db))
    return {"rows": rows}


class Batch(Model):
    rows: list[dict] = Field(min_length=1, max_length=MAX_ROWS)
    duplicates: Literal["skip", "replace"]


@api.post("/imports/confirm")
def confirm(batch: Batch, db=Depends(database)):
    added = skipped = replaced = 0
    for index, row in enumerate(batch.rows, 1):
        try:
            # Preview returns canonical decimal strings. Validate those without locale conversion.
            try:
                p = Product(**row)
            except ValidationError:
                p = normalize(row)
        except (ValidationError, ValueError, TypeError) as exc:
            raise HTTPException(422, f"Row {index}: {exc}") from exc
        existing = db.scalar(select(Item).where(Item.sku == p.sku))
        if existing and batch.duplicates == "skip":
            skipped += 1
            continue
        obj = save(db, p, existing)
        obj.demo = False
        db.flush()
        replaced += int(existing is not None)
        added += int(existing is None)
    commit(db)
    return dict(added=added, skipped=skipped, replaced=replaced)


def download(fields, rows, fmt, name, numeric):
    mime = (
        "text/csv"
        if fmt == "csv"
        else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    return Response(
        report(fields, rows, fmt, numeric),
        media_type=mime,
        headers={
            "Content-Disposition": f'attachment; filename="sellerlens-{name}.{fmt}"'
        },
    )


@api.get("/exports/products")
def export(
    format: Literal["csv", "xlsx"] = "csv",
    kind: Literal["products", "loss", "template"] = "products",
    currency: Currency = "TRY",
    db=Depends(database),
):
    fields = list(FIELDS)
    if kind == "template":
        rows = [next(samples()).model_dump(mode="json")]
    else:
        fields += [
            "revenue",
            "expenses",
            "profit",
            "margin",
            "roi",
            "break_even",
            "status",
        ]
        rows = [
            {**p, **p["result"]}
            for p in items(db, currency)
            if kind == "products" or p["result"]["status"] == "loss"
        ]
    return download(fields, rows, format, kind, set(fields) - LABELS - {"status"})


@api.get("/exports/comparison")
def export_compare(
    product_id: int, format: Literal["csv", "xlsx"] = "csv", db=Depends(database)
):
    p = Product(**get(db, Item, product_id).data)
    fields = [
        "marketplace",
        "currency",
        "selling_price",
        "expenses",
        "profit",
        "margin",
        "break_even",
    ]
    return download(fields, comparison(p, db), format, "comparison", fields[2:])


app.include_router(api)
dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="ui")
