# Local REST API

Base path `/api/v1`. Send JSON for writes except multipart field `file` for import preview. Decimal outputs are strings. Financial targets and ratios can be null. Validation failures return HTTP 422, a duplicate SKU returns 409 and a missing record returns 404. A successful product deletion returns 204.

| Route | Operation |
| --- | --- |
| GET /health | Local health check |
| GET, POST /products | Read catalog or create product. Optional currency filter on GET. |
| GET, PUT, DELETE /products/{id} | Retrieve, replace or delete a record |
| POST /calculations/profit, /calculations/break-even, /calculations/target-price | Submit a quote for the complete unit estimate and required list prices |
| POST /calculations/discount | Submit baseline and scenario quotes to get a discount curve |
| POST /calculations/price-curve | Submit one quote to sample unit profit across list prices at a fixed discount |
| GET, POST /marketplaces and PUT /marketplaces/{id} | List, create and edit fee profiles |
| POST /marketplaces/compare | Compare all profiles matching the supplied currency |
| POST /imports/preview | Inspect row data, validation and estimated profit without saving |
| POST /imports/confirm | Submit selected product rows and duplicates policy, skip or replace |
| GET /analytics/summary | Select currency for product counts, mean margins and expenses |
| GET /exports/products | Choose kind products, loss or template, plus currency and format csv or xlsx |
| GET /exports/comparison | Supply product_id and format for a marketplace report |
| GET, PUT /settings | Read and replace local preferences |
| POST, DELETE /demo | Load marked samples into an empty catalog or remove marked products |

The generated [OpenAPI JSON](../openapi/sellerlens.json) describes input fields and constraints. From the repository root run `python scripts/release_assets.py` with the backend environment active to refresh the snapshot and import examples. HTTP routing and validation sit outside the pricing engine, so a future API proxy can forward the versioned routes.

