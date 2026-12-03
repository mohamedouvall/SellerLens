import pytest
from pydantic import ValidationError
from app.domain import Quote, calculate


def calc(**kw):
    data = dict(
        selling_price=500,
        product_cost=200,
        commission_rate=15,
        shipping_cost=40,
        packaging_cost=10,
        advertising_cost=25,
    )
    return calculate(Quote(**(data | kw)))


def test_reference():
    r = calc()
    assert [
        r[k]
        for k in ("commission", "expenses", "profit", "margin", "roi", "break_even")
    ] == ["75.00", "350.00", "150.00", "30.00", "75.00", "323.53"]


@pytest.mark.parametrize(
    "kw,key,value",
    [
        ({"selling_price": 100}, "status", "loss"),
        ({"selling_price": 0}, "margin", None),
        ({"product_cost": 0}, "roi", None),
        ({"commission_rate": 0}, "profit", "225.00"),
        ({"payment_processing_rate": 2}, "profit", "140.00"),
        ({"fixed_transaction_fee": 10}, "expenses", "360.00"),
        ({"discount_rate": 10}, "profit", "107.50"),
        ({"target_profit": 150}, "target_price", "500.00"),
        ({"target_margin": 30}, "margin_price", "500.00"),
        ({"target_margin": 85}, "margin_price", None),
        ({"discount_rate": 100}, "break_even", None),
        ({"commission_rate": 100}, "break_even", None),
        ({"selling_price": "0.10", "commission_rate": 5}, "commission", "0.01"),
        ({"discount_rate": 50}, "break_even", "647.06"),
        ({"selling_price": 275, "commission_rate": 0}, "status", "even"),
        ({"return_cost": 3}, "profit", "147.00"),
    ],
)
def test_prices(kw, key, value):
    assert calc(**kw)[key] == value


@pytest.mark.parametrize(
    "kw",
    [
        {"product_cost": -1},
        {"commission_rate": 101},
        {"target_margin": -2},
        {"selling_price": "Infinity"},
        {"currency": "GBP"},
    ],
)
def test_invalid(kw):
    with pytest.raises(ValidationError):
        calc(**kw)
