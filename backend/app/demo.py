from .domain import Product

NAMES = [
    "Trendyol",
    "Hepsiburada",
    "Amazon Türkiye",
    "n11",
    "Independent store",
    "Custom marketplace",
]
SAMPLES = [
    ("Wireless headphones", "Electronics", 500, 200, 15, 40, 10, 25),
    ("Stoneware mug", "Home", 150, 95, 15, 30, 8, 8),
    ("Canvas backpack", "Accessories", 680, 330, 10, 35, 12, 25),
    ("USB-C cable", "Electronics", 100, 65, 10, 20, 5, 0),
    ("Desk lamp", "Home", 420, 275, 14, 30, 10, 12),
    ("Steel water bottle", "Outdoors", 280, 125, 12, 28, 8, 16),
]


def samples():
    for i, (
        name,
        category,
        price,
        cost,
        commission,
        shipping,
        packaging,
        ads,
    ) in enumerate(SAMPLES):
        yield Product(
            sku=f"DEMO-{101 + i}",
            product_name=name,
            category=category,
            marketplace=NAMES[i],
            selling_price=price,
            product_cost=cost,
            commission_rate=commission,
            shipping_cost=shipping,
            packaging_cost=packaging,
            advertising_cost=ads,
        )
