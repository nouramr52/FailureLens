"""Pytest fixtures for FailureLens backend API tests."""

from collections.abc import Generator
import os
from pathlib import Path
import sys
from uuid import UUID

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings  # noqa: E402
from app.database import Base, build_engine, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Project  # noqa: E402


@pytest.fixture(scope="session")
def test_engine(tmp_path_factory: pytest.TempPathFactory):
    """Use TEST_DATABASE_URL if set, else DATABASE_URL from .env (PostgreSQL).

    When running against PostgreSQL, ensures tables exist (matching Alembic migrations).
    """
    db_url = os.getenv("TEST_DATABASE_URL") or settings.database_url
    if db_url.startswith("sqlite") and db_url == "sqlite:///:memory:":
        # Use a file-backed SQLite DB if explicitly requested so persistence across sessions is real
        db_file = tmp_path_factory.mktemp("db") / "test_failurelens.db"
        db_url = f"sqlite:///{db_file}"

    eng = build_engine(db_url)
    Base.metadata.create_all(bind=eng)
    yield eng
    eng.dispose()


@pytest.fixture(scope="session")
def session_factory(test_engine):
    return sessionmaker(
        bind=test_engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
        class_=Session,
    )


@pytest.fixture()
def db_session(session_factory) -> Generator[Session, None, None]:
    db = session_factory()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def created_project_ids() -> list[UUID]:
    return []


@pytest.fixture()
def client(session_factory, created_project_ids: list[UUID]) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the test DB, cleaning up created projects after test."""

    def _override_get_db() -> Generator[Session, None, None]:
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db

    # Track projects created during the test so cleanup only deletes test data.
    with session_factory() as pre_db:
        existing_ids = set(pre_db.scalars(select(Project.id)).all())

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()

    with session_factory() as cleanup_db:
        all_ids = set(cleanup_db.scalars(select(Project.id)).all())
        to_delete = (all_ids - existing_ids) | set(created_project_ids)
        for project_id in to_delete:
            project = cleanup_db.get(Project, project_id)
            if project is not None:
                cleanup_db.delete(project)
        cleanup_db.commit()
