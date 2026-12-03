# ◩ SellerLens

**Know your real profit before you sell.**

SellerLens is a local pricing workspace for independent online sellers. A marketplace discount reduces the revenue you keep, while shipping and advertising can still cost the same per sale. Enter your own costs and fee agreements to see the estimated profit before income tax, the break-even list price and the price required to reach a target margin.

![SellerLens dashboard showing the fictional TRY catalog](docs/dashboard.png)

## Run locally

On Windows, double-click **Start SellerLens.cmd** in File Explorer. Keep the terminal window open while using the app. The browser opens after both the health endpoint and the dashboard respond. If you closed the terminal, double-click the launcher again.

Install Python 3.10–3.13 and Node.js 22 or 24 with npm. In a terminal opened in the SellerLens folder, run:

```powershell
python scripts/start.py
```

On macOS/Linux use `python3 scripts/start.py`. The launcher creates a virtual environment, installs pinned packages, builds the client and opens [SellerLens](http://127.0.0.1:8000). First installation needs internet access. Press Ctrl+C in the terminal to stop. Subsequent launches reuse installed packages. The compiled client and API run on a single localhost port. Swagger and ReDoc use their default CDN assets when opened.

For a manual Windows installation from the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

On macOS/Linux replace `.\.venv\Scripts\python.exe` with `.venv/bin/python` and `npm.cmd` with `npm`. For development, add `--reload` to the API command and run `npm run dev --prefix frontend` in a second terminal. The Vite client at [localhost:5173](http://127.0.0.1:5173) proxies API calls to port 8000.

## First sale estimate

1. Open **New product**. Enter a name, SKU, category and marketplace. For the reference example enter TRY 500 selling price, 200 product cost, 15% commission, 40 shipping, 10 packaging and 25 advertising.
2. The estimate shows TRY 150 profit, a 30% margin and a TRY 323.53 break-even list price. Change a cost or discount to recalculate. Set target profit and target margin to see two independent required prices.
3. Save the product. Use **Products** to search, filter, sort, duplicate, edit or delete it.
4. In **Settings**, enter your own marketplace terms and minimum acceptable margin. Profiles start at zero. **Apply profile defaults** explicitly copies a same-currency profile into the calculator. Later profile edits preserve saved product costs.

![SellerLens calculator with the reference example](docs/calculator.png)

## Sales tools

| Workspace | Use |
| --- | --- |
| Dashboard | Review product counts, costs, individual estimated profits, margin extremes and marketplace averages for the selected currency. |
| Marketplace comparison | Apply each matching profile to the same product. Ties share the highest-profit label. Demand and sales volume can change the commercial result. |
| Pricing simulator | Start from the current draft or a saved product. Adjust a scenario independently and inspect the discount curve against zero profit. |
| Import / Export | Preview a CSV or XLSX, review computed profit and row errors, exclude rows, then explicitly skip or replace duplicate SKUs. Export product, loss or marketplace reports. |
| Settings | Configure marketplace fees, acceptable margin, English or Turkish language and default currency. |
| About | Review assumptions and access the API reference. |

The dashboard starts empty. **Load illustrative demo** adds six marked fictional examples, including break-even and loss cases, to an empty catalog. **Settings → Remove demo products** removes marked examples. Saving your own product or importing alongside examples requires confirmation. Importing the files in `examples/` follows the regular import workflow and creates ordinary catalog records.

## Imports and reports

Download a blank-workflow template containing one example from Import / Export, or use [sample CSV](examples/sample-products.csv) and [sample workbook](examples/sample-products.xlsx). Keep the headers. SKU and marketplace names are text. Match an existing marketplace name or create a profile first. Money columns allow two decimal places and percentage columns allow four. Supply percentages as 15 for 15%.

CSV accepts UTF-8 with or without BOM and comma, semicolon or tab delimiters. Use a semicolon-separated file for Turkish comma decimals. Examples include `1249,50` and `1.249,50`. Text such as `1.234` is ambiguous and receives a row error. Use numeric cells in Excel or ungrouped, unambiguous text. Limits are 2 MiB, 2,000 rows and 16 MiB expanded XLSX content. Correct errors in the source and preview again, or leave the affected rows excluded. Confirm writes accepted rows in one transaction. Reports include calculated columns and have a different column layout from import templates.

## Architecture

```mermaid
flowchart LR
  A[Browser • React and TypeScript] -->|localhost /api/v1| B[FastAPI and Pydantic]
  B --> C[Decimal pricing engine]
  B --> D[SQLAlchemy]
  D --> E[(SQLite catalog)]
  B --> F[CSV and OpenPyXL]
```

Vite builds the client. Tailwind, local CSS, Lucide icons and Recharts supply the interface. FastAPI serves the built assets. SQLite stores indexed SKUs, marketplace foreign keys, preferences and validated product snapshots with decimal strings. The default catalog is `~/.sellerlens/catalog.sqlite3`. Stop the server before copying this file for a backup. Set `SELLERLENS_DB` to an alternate file path before startup to use a separate catalog.

| Directory | Contents |
| --- | --- |
| backend/app, backend/tests | REST routes, database models, pricing, interchange and tests |
| frontend/src, frontend/e2e | React views, translations, styling, browser checks |
| docs, examples, openapi | Methodology, screenshots, sample imports and generated API contract |
| scripts, .github/workflows | Launcher, test server, asset generation and CI |

## API and calculations

Explore [Swagger UI](http://127.0.0.1:8000/docs), [ReDoc](http://127.0.0.1:8000/redoc), the [live schema](http://127.0.0.1:8000/openapi.json) or the [repository specification](openapi/sellerlens.json). See [API guide](docs/api-reference.md) and [calculation methodology](docs/calculation-methodology.md).

## Verification

In an activated Python virtual environment with the backend dependencies installed, run from the repository root:

```sh
cd backend
python -m pytest -q
cd ../frontend
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts its own local server with a temporary SQLite database. To use installed Chrome, set `BROWSER_CHANNEL=chrome`. Set `SELLERLENS_PYTHON` if the test server should use a specific Python executable. CI runs these checks on pushes and pull requests.

## Limits and roadmap

SellerLens estimates unit economics with tax-exclusive inputs. It is an educational and practical estimation tool. Consult a qualified accountant for accounting or tax decisions. Rates apply to discounted revenue. Return costs are a seller-supplied expected amount per sale. The app supports TRY, USD, EUR and MRU as distinct currencies. Catalog estimates measure individual products without sales quantities or realized business income.

The local service is designed for one user. The current release loads its catalog into memory for dashboard queries and filtering. Future improvements include paginated large catalogs, sales-quantity reporting, Arabic with RTL layout, French and additional fee bases with explicit rules.

## Contributing and license

See [contribution guidelines](CONTRIBUTING.md). SellerLens is distributed under the [MIT license](LICENSE).

