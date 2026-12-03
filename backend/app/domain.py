"""All prices are tax exclusive. Percentage inputs are percentage points."""

from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

D = Decimal
CENT = D(".01")
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
Rate = Annotated[Decimal, Field(ge=0, le=100, max_digits=7, decimal_places=4)]
Label = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
Currency = Literal["TRY", "USD", "EUR", "MRU"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Fees(Model):
    commission_rate: Rate = D(0)
    payment_processing_rate: Rate = D(0)
    fixed_transaction_fee: Money = D(0)
    shipping_cost: Money = D(0)
    advertising_cost: Money = D(0)
    other_costs: Money = D(0)
    currency: Currency = "TRY"


class Profile(Fees):
    name: Label


class Quote(Fees):
    selling_price: Money
    product_cost: Money
    packaging_cost: Money = D(0)
    return_cost: Money = D(0)
    discount_rate: Rate = D(0)
    target_profit: Money = D(0)
    target_margin: Rate = D(20)


class Product(Quote):
    sku: Label
    product_name: Label
    category: Label
    marketplace: Label


class Settings(Model):
    language: Literal["en", "tr"] = "en"
    default_currency: Currency = "TRY"
    minimum_profit_margin: Rate = D(10)


def money(value, rounding=ROUND_HALF_UP):
    return format(value.quantize(CENT, rounding=rounding), "f")


def calculate(q: Quote, minimum=D(10)):
    discount_factor = 1 - q.discount_rate / 100
    revenue = q.selling_price * discount_factor
    rate = (q.commission_rate + q.payment_processing_rate) / 100
    commission = revenue * q.commission_rate / 100
    processing = revenue * q.payment_processing_rate / 100
    costs = {
        k: getattr(q, k)
        for k in (
            "product_cost",
            "shipping_cost",
            "packaging_cost",
            "advertising_cost",
            "other_costs",
            "fixed_transaction_fee",
            "return_cost",
        )
    }
    fixed = sum(costs.values())
    total = fixed + commission + processing
    profit = revenue - total
    margin = profit / revenue * 100 if revenue else None

    def list_price(numerator, fee_factor):
        divisor = fee_factor * discount_factor
        return money(numerator / divisor, ROUND_CEILING) if divisor > 0 else None

    status = (
        "loss"
        if profit < 0
        else "even"
        if profit == 0
        else "low"
        if margin is not None and margin < minimum
        else "profitable"
    )
    return dict(
        revenue=money(revenue),
        commission=money(commission),
        processing=money(processing),
        fixed_expenses=money(fixed),
        percentage_fees=money(commission + processing),
        expenses=money(total),
        profit=money(profit),
        margin=money(margin) if margin is not None else None,
        roi=money(profit / q.product_cost * 100) if q.product_cost else None,
        break_even=list_price(fixed, 1 - rate),
        target_price=list_price(fixed + q.target_profit, 1 - rate),
        margin_price=list_price(fixed, 1 - rate - q.target_margin / 100),
        breakdown={
            k: money(v)
            for k, v in {
                **costs,
                "commission": commission,
                "processing": processing,
            }.items()
        },
        status=status,
    )
