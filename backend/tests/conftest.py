import os
import tempfile
from pathlib import Path

# Always isolate the test catalog, including when SELLERLENS_DB was set by a user.
_test_directory = tempfile.TemporaryDirectory()
os.environ["SELLERLENS_DB"] = str(Path(_test_directory.name) / "test.sqlite3")


def pytest_sessionfinish(session, exitstatus):
    from app.db import engine

    engine.dispose()
    _test_directory.cleanup()
