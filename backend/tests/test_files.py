import csv
import io

import pytest

from app.demo import samples
from app.files import FIELDS, MAX_BYTES, parse_file


def preview(value):
    row = next(samples()).model_dump(mode="json")
    row["selling_price"] = value
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=FIELDS, delimiter=";")
    writer.writeheader()
    writer.writerow(row)
    return parse_file("test.csv", output.getvalue().encode())[0]


def test_turkish_prices():
    assert preview("1.249,50")["data"]["selling_price"] == "1249.50"
    assert preview("249,50")["data"]["selling_price"] == "249.50"
    assert "ambiguous" in preview("1.234")["error"]
    assert "Missing values" in preview("")["error"]


@pytest.mark.parametrize(
    "filename,content",
    [
        ("data.csv", b"x" * (MAX_BYTES + 1)),
        ("data.xlsx", b"broken"),
        ("data.exe", b"invalid"),
        ("data.csv", b""),
    ],
)
def test_invalid_uploads(filename, content):
    with pytest.raises(ValueError):
        parse_file(filename, content)
