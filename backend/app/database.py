"""SQLAlchemy 2.0 engine, session factory, and declarative base."""

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import normalize_database_url, settings


class Base(DeclarativeBase):
    """Base class for all FailureLens ORM models."""


def build_engine(database_url: str):
    """Create a SQLAlchemy 2.0 engine configured for PostgreSQL (or SQLite in local fallback)."""
    normalized_url = normalize_database_url(database_url)
    connect_args = {}
    engine_kwargs = {"pool_pre_ping": True}

    if normalized_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False

    eng = create_engine(normalized_url, connect_args=connect_args, **engine_kwargs)

    if normalized_url.startswith("sqlite"):
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return eng


engine = build_engine(settings.sqlalchemy_database_url)
SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
