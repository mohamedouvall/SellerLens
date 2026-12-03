"""Regenerate OpenAPI and the two fictional import templates."""

import json
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))
with TemporaryDirectory() as tmp:
    os.environ["SELLERLENS_DB"] = str(Path(tmp) / "assets.sqlite3")
    from app.main import app
    from app.demo import samples
    from app.files import FIELDS, LABELS, report

    (root / "openapi").mkdir(exist_ok=True)
    (root / "examples").mkdir(exist_ok=True)
    (root / "openapi/sellerlens.json").write_text(
        json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    for fmt in ("csv", "xlsx"):
        (root / f"examples/sample-products.{fmt}").write_bytes(
            report(
                FIELDS,
                [p.model_dump(mode="json") for p in samples()],
                fmt,
                set(FIELDS) - LABELS,
            )
        )
