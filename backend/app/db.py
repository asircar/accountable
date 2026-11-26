"""The database: the engine, the four tables and their indexes (spec 2.3)."""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

from fastapi import Depends
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Table,
    Text,
    and_,
    create_engine,
    event,
    false,
    func,
    or_,
)

ROOT = Path(__file__).resolve().parents[2]

STAGE_KEYS = ("new", "qualified", "proposal", "negotiation", "won", "lost")
FURTHEST_KEYS = ("new", "qualified", "proposal", "negotiation", "won")
STATUS_KEYS = ("lead", "qualified", "customer")
ACTIVITY_KINDS = ("note", "call", "email", "stage_change")

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)
Index("ux_organizations_name", func.lower(organizations.c.name), unique=True)

_contact_status = Column("status", Text, nullable=False, default="lead")
contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    _contact_status,
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_contact_status.in_(STATUS_KEYS), name="ck_contacts_status"),
)
Index("ix_contacts_organization", contacts.c.organization_id)
Index("ix_contacts_status", contacts.c.status)
Index("ix_contacts_name", func.lower(contacts.c.name))

_deal_stage = Column("stage", Text, nullable=False)
_deal_furthest = Column("furthest_stage", Text, nullable=False)
_deal_value = Column("value_cents", Integer, nullable=False)
_deal_probability = Column("probability", Integer, nullable=False)
deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("main_contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    _deal_stage,
    _deal_furthest,
    _deal_value,
    _deal_probability,
    Column("close_date", Date, nullable=False),
    Column("position", Float, nullable=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_deal_stage.in_(STAGE_KEYS), name="ck_deals_stage"),
    CheckConstraint(_deal_furthest.in_(FURTHEST_KEYS), name="ck_deals_furthest_stage"),
    CheckConstraint(_deal_value >= 0, name="ck_deals_value"),
    CheckConstraint(and_(_deal_probability >= 0, _deal_probability <= 100), name="ck_deals_probability"),
)
Index("ix_deals_organization", deals.c.organization_id)
Index("ix_deals_main_contact", deals.c.main_contact_id)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_deals_close_date", deals.c.close_date)
Index("ix_deals_name", func.lower(deals.c.name))

_activity_kind = Column("kind", Text, nullable=False)
_activity_contact = Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"))
_activity_deal = Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"))
_activity_follow_up_date = Column("follow_up_date", Date)
_activity_follow_up_done = Column("follow_up_done", Boolean, nullable=False, default=False)
activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    _activity_kind,
    _activity_contact,
    _activity_deal,
    Column("description", Text, nullable=False),
    Column("from_stage", Text),
    Column("to_stage", Text),
    Column("occurred_at", DateTime, nullable=False),
    _activity_follow_up_date,
    _activity_follow_up_done,
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    CheckConstraint(_activity_kind.in_(ACTIVITY_KINDS), name="ck_activities_kind"),
    CheckConstraint(
        or_(
            and_(_activity_contact.is_not(None), _activity_deal.is_(None)),
            and_(_activity_contact.is_(None), _activity_deal.is_not(None)),
        ),
        name="ck_activities_one_parent",
    ),
)
Index("ix_activities_contact_time", activities.c.contact_id, activities.c.occurred_at)
Index("ix_activities_deal_time", activities.c.deal_id, activities.c.occurred_at)
Index("ix_activities_time", activities.c.occurred_at)
Index(
    "ix_activities_open_follow_ups",
    activities.c.follow_up_date,
    sqlite_where=and_(activities.c.follow_up_date.is_not(None), activities.c.follow_up_done == false()),
    postgresql_where=and_(activities.c.follow_up_date.is_not(None), activities.c.follow_up_done == false()),
)


def database_path() -> Path:
    """ACCOUNTABLE_DATABASE when it's set (the tests use it), otherwise data/accountable.db."""
    configured = os.environ.get("ACCOUNTABLE_DATABASE")
    return Path(configured) if configured else ROOT / "data" / "accountable.db"


_engine: Engine | None = None
_engine_path: Path | None = None


def get_engine() -> Engine:
    """The engine for the current database file, made on first use."""
    global _engine, _engine_path
    path = database_path()
    if _engine is None or _engine_path != path:
        if _engine is not None:
            _engine.dispose()
        path.parent.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{path}")
        event.listen(_engine, "connect", _on_connect)
        _engine_path = path
    return _engine


def reset_engine() -> None:
    """Forget the engine, so the next use opens the file ACCOUNTABLE_DATABASE names now."""
    global _engine, _engine_path
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _engine_path = None


def _on_connect(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")
    cursor.execute("PRAGMA busy_timeout = 10000")
    cursor.execute("PRAGMA journal_mode = WAL")
    cursor.close()


def create_tables(engine: Engine | None = None) -> None:
    metadata.create_all(engine or get_engine())


def init_database(seed_if_new: bool = True) -> bool:
    """Creates the tables. A database file that didn't exist gets the sample data (GEN-5).
    Returns whether the file was new."""
    is_new = not database_path().exists()
    engine = get_engine()
    create_tables(engine)
    if is_new and seed_if_new:
        from backend.app import seed

        seed.load_sample_data(engine)
    return is_new


def connection() -> Iterator[Connection]:
    """One transaction for each request, committed when it succeeds. Routes use it
    through TRANSACTION below, never on its own."""
    with get_engine().begin() as conn:
        yield conn


# FastAPI ends a dependency with yield after the reply has been sent, unless its
# scope is "function". The commit has to happen before the reply, or the browser's
# next request could read the database before the change is in it, and a commit
# that failed would follow a reply that said the save worked.
TRANSACTION = Depends(connection, scope="function")
