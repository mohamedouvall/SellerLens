# SellerLens implementation plan

Build a local FastAPI monolith with SQLite and a React client served from the same origin. Persist decimal strings and product-specific fee snapshots. Scope all money reports to one currency. Start with an empty catalog and mark demo records explicitly.

| Phase | Acceptance check |
| --- | --- |
| Foundation | Decimal reference example yields 150 TRY profit and 323.53 break-even list price. |
| Catalog | CRUD, unique SKUs, profile defaults and thresholds survive restart. |
| Tools | Compare profiles, simulate promotions, preview and confirm CSV/XLSX, export safe reports. |
| Interface | Eight responsive views in English and Turkish, with currency-specific dashboard and optional demo records. |
| QA | Execute financial, REST, import/export, UI and build checks from isolated development environments. |
| Release | Include CI, MIT license, screenshots, OpenAPI snapshot and reproducible local instructions. |

## Design
A navy sidebar anchors a white financial workspace. Use emerald #08765d for gains, navy #142c38 for text, red #b83f45 for losses, amber #996308 for warnings and mist #f4f7f6 for canvas. Use locally available Inter or system sans with tabular figures. Align product labels left and numbers right. The profit chart centers on zero so losses read clearly. Prefer one shared KPI strip with dividers over individual floating tiles.

## Dependencies and risks
Use Python 3.10+, FastAPI, SQLAlchemy, Pydantic, OpenPyXL, React, Vite, TypeScript and Lucide. Use lightweight native chart rendering where practical. Percentages use 0–100 units. Fixed and percentage fees have explicit fields. Round required prices upward to a cent. Avoid ambiguous thousands separators in text imports. Treat spreadsheets as untrusted data. Dependency downloads require network access at installation time.
