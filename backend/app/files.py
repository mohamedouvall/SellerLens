"""Bounded, in-memory interchange for a single local catalog."""

import csv
import io
import re
from pathlib import Path
from zipfile import ZipFile, BadZipFile

from openpyxl import Workbook, load_workbook
from pydantic import ValidationError

from .domain import Product

REQUIRED = "sku product_name category marketplace selling_price product_cost commission_rate shipping_cost packaging_cost advertising_cost other_costs discount_rate".split()
FIELDS = REQUIRED + [k for k in Product.model_fields if k not in REQUIRED]
LABELS = {"sku", "product_name", "category", "marketplace", "currency"}
MAX_BYTES = 2 * 1024 * 1024
MAX_ROWS = 2000


def normalize(row):
    clean = {k: v for k, v in row.items() if v is not None and str(v).strip()}
    for k in clean.keys() - LABELS:
        val = clean[k]
        if isinstance(val, str):
            val = val.strip()
            if re.fullmatch(r"[+-]?\d{1,3}([.,]\d{3})+", val):
                raise ValueError(f"{k}: ambiguous separator ({val})")
            if re.fullmatch(r"\d{1,3}(\.\d{3})+,\d{1,2}", val):
                val = val.replace(".", "")
            clean[k] = val.replace(",", ".")
    return Product.model_validate(clean)


def parse_file(filename, content):
    if not content or len(content) > MAX_BYTES:
        raise ValueError("Select a nonempty file of at most 2 MiB.")
    ext = Path(filename or "").suffix.lower()
    if ext == ".csv":
        raw = content.decode("utf-8-sig")
        header = raw.splitlines()[0]
        delimiter = max((",", ";", "\t"), key=header.count)
        rows = csv.reader(
            io.StringIO(raw, newline=""), delimiter=delimiter, strict=True
        )
    elif ext == ".xlsx":
        try:
            with ZipFile(io.BytesIO(content)) as archive:
                if (
                    len(archive.infolist()) > 200
                    or sum(f.file_size for f in archive.infolist()) > 16 * 1024**2
                ):
                    raise ValueError("Workbook exceeds the expanded size limit.")
            book = load_workbook(io.BytesIO(content), read_only=True, data_only=False)
            sheet = book.active
            if sheet.max_column and sheet.max_column > 64:
                raise ValueError("Too many columns.")
            rows = sheet.values
        except (BadZipFile, KeyError, OSError) as exc:
            raise ValueError("Invalid XLSX workbook.") from exc
    else:
        raise ValueError("Select a CSV or XLSX file.")
    fields = [str(k).strip() for k in next(rows, [])]
    missing = set(REQUIRED) - set(fields)
    if missing or len(fields) != len(set(fields)) or set(fields) - set(FIELDS):
        raise ValueError(
            "Check template headers. Missing: " + ", ".join(sorted(missing))
        )
    result = []
    for i, values in enumerate(rows, 2):
        if i > MAX_ROWS + 1:
            raise ValueError("Maximum 2000 rows per import.")
        if all(v in (None, "") for v in values):
            continue
        row = dict(zip(fields, values))
        error = None
        try:
            empty = [
                k for k in REQUIRED if row.get(k) is None or not str(row[k]).strip()
            ]
            if empty:
                raise ValueError("Missing values: " + ", ".join(empty))
            if len(values) > len(fields):
                raise ValueError("Extra cells beyond the header.")
            product = normalize(row)
            row = product.model_dump(mode="json")
        except ValidationError as exc:
            error = ", ".join(f"{e['loc'][0]}: {e['msg']}" for e in exc.errors())
        except ValueError as exc:
            error = str(exc)
        result.append(dict(line=i, data=row, error=error))
    if not result:
        raise ValueError("The file contains no product rows.")
    return result


def report(fields, rows, fmt, numeric=()):
    def cells(row):
        for field in fields:
            value = row.get(field)
            if field in numeric and value is not None:
                from decimal import Decimal

                yield Decimal(str(value))
            elif isinstance(value, str) and (
                value.lstrip().startswith(("=", "+", "-", "@"))
                or value.startswith(("\t", "\r", "\n"))
            ):
                yield "'" + value
            else:
                yield value

    if fmt == "csv":
        out = io.StringIO(newline="")
        writer = csv.writer(out)
        writer.writerow(fields)
        writer.writerows(cells(row) for row in rows)
        return out.getvalue().encode("utf-8-sig")
    book = Workbook()
    ws = book.active
    ws.title = "SellerLens"
    ws.append(fields)
    for row in rows:
        ws.append(list(cells(row)))
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()
