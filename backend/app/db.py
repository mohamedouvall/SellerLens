import os
from pathlib import Path
from datetime import datetime, timezone

from sqlalchemy import Boolean, ForeignKey, Integer, String, JSON, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

path = Path(
    os.environ.get("SELLERLENS_DB", Path.home() / ".sellerlens" / "catalog.sqlite3")
)
path.parent.mkdir(parents=True, exist_ok=True)
engine = create_engine(
    "sqlite:///" + str(path.resolve()), connect_args={"check_same_thread": False}
)


@event.listens_for(engine, "connect")
def configure(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")
    connection.execute("PRAGMA busy_timeout=5000")


Session = sessionmaker(engine)


class Base(DeclarativeBase):
    pass


def now():
    return datetime.now(timezone.utc).isoformat()


class Market(Base):
    __tablename__ = "marketplaces"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    data: Mapped[dict] = mapped_column(JSON)


class Item(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(120, collation="NOCASE"), unique=True)
    marketplace_id: Mapped[int] = mapped_column(ForeignKey("marketplaces.id"))
    data: Mapped[dict] = mapped_column(JSON)
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[str] = mapped_column(default=now)
    updated_at: Mapped[str] = mapped_column(default=now, onupdate=now)


class Preference(Base):
    __tablename__ = "settings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)
