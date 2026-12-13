"""SQLAlchemy 2.0 ORM models for the FailureLens persistent storage layer."""

import enum
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    JSON,
    String,
    Table,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

# Uses native PostgreSQL JSONB on PostgreSQL while remaining portable for SQLAlchemy metadata inspection.
JSONBType = JSON().with_variant(JSONB(), "postgresql")


class ExperimentOutcome(str, enum.Enum):
    """Strict enumeration of allowed experiment run outcomes."""

    OBSERVED = "observed"
    NOT_OBSERVED = "not_observed"
    INCONCLUSIVE = "inconclusive"
    NOT_RUN = "not_run"


RISK_PREDICTION_SCOPE = "commit_defect_baseline"


analysis_components = Table(
    "analysis_components",
    Base.metadata,
    Column(
        "analysis_id",
        Uuid(as_uuid=True),
        ForeignKey("analyses.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column(
        "component_id",
        Uuid(as_uuid=True),
        ForeignKey("components.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)


class Project(Base):
    """Top-level software project tracked by FailureLens."""

    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    repo_url: Mapped[str] = mapped_column(String(1024), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    components: Mapped[list["Component"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    component_relationships: Mapped[list["ComponentRelationship"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    change_sets: Mapped[list["ChangeSet"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    snapshots: Mapped[list["Snapshot"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    analyses: Mapped[list["Analysis"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    hypotheses: Mapped[list["Hypothesis"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    experiment_runs: Mapped[list["ExperimentRun"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )
    risk_predictions: Mapped[list["RiskPrediction"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )


class Component(Base):
    """A service, module, or architectural unit within a project."""

    __tablename__ = "components"
    __table_args__ = (
        UniqueConstraint("project_id", "name", name="uq_components_project_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    path_mapping: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="components")
    analyses: Mapped[list["Analysis"]] = relationship(
        secondary=analysis_components, back_populates="components"
    )
    hypotheses: Mapped[list["Hypothesis"]] = relationship(back_populates="component")


class ComponentRelationship(Base):
    """Directed dependency edge between two components in the same project."""

    __tablename__ = "component_relationships"
    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "source_component_id",
            "target_component_id",
            "relation_type",
            name="uq_component_relationships_edge",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_component_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("components.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    target_component_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("components.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    relation_type: Mapped[str] = mapped_column(String(100), nullable=False)
    provenance: Mapped[str] = mapped_column(String(255), nullable=False)

    project: Mapped["Project"] = relationship(back_populates="component_relationships")
    source_component: Mapped["Component"] = relationship(foreign_keys=[source_component_id])
    target_component: Mapped["Component"] = relationship(foreign_keys=[target_component_id])


class ChangeSet(Base):
    """Structured representation of a code or configuration change between two commits."""

    __tablename__ = "change_sets"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    base_commit: Mapped[str] = mapped_column(String(64), nullable=False)
    head_commit: Mapped[str] = mapped_column(String(64), nullable=False)
    changed_files: Mapped[list[Any]] = mapped_column(JSONBType, nullable=False)
    change_kind: Mapped[str] = mapped_column(String(100), nullable=False)
    diff_details: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="change_sets")
    analyses: Mapped[list["Analysis"]] = relationship(back_populates="change_set")


class Snapshot(Base):
    """Point-in-time configuration and metadata snapshot for a commit."""

    __tablename__ = "snapshots"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    commit_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    config: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    missing_fields: Mapped[list[str]] = mapped_column(JSONBType, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="snapshots")
    analyses: Mapped[list["Analysis"]] = relationship(back_populates="snapshot")
    experiment_runs: Mapped[list["ExperimentRun"]] = relationship(back_populates="snapshot")
    risk_predictions: Mapped[list["RiskPrediction"]] = relationship(back_populates="snapshot")


class Analysis(Base):
    """Change-impact analysis linking a ChangeSet, Snapshot, and affected Components."""

    __tablename__ = "analyses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    change_set_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("change_sets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("snapshots.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reasons: Mapped[list[Any]] = mapped_column(JSONBType, nullable=False)
    warnings: Mapped[list[Any]] = mapped_column(JSONBType, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    project: Mapped["Project"] = relationship(back_populates="analyses")
    change_set: Mapped["ChangeSet"] = relationship(back_populates="analyses")
    snapshot: Mapped["Snapshot"] = relationship(back_populates="analyses")
    components: Mapped[list["Component"]] = relationship(
        secondary=analysis_components, back_populates="analyses"
    )
    hypotheses: Mapped[list["Hypothesis"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )


class Hypothesis(Base):
    """Testable failure hypothesis generated for an analysis and target component."""

    __tablename__ = "hypotheses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    analysis_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("analyses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    component_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("components.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scenario: Mapped[str] = mapped_column(Text, nullable=False)
    conditions: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    source: Mapped[str] = mapped_column(String(100), nullable=False)
    proposed_test: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="hypotheses")
    analysis: Mapped["Analysis"] = relationship(back_populates="hypotheses")
    component: Mapped["Component"] = relationship(back_populates="hypotheses")
    experiment_runs: Mapped[list["ExperimentRun"]] = relationship(
        back_populates="hypothesis", cascade="all, delete-orphan"
    )


class ExperimentRun(Base):
    """Recorded experimental validation run for a hypothesis against a snapshot."""

    __tablename__ = "experiment_runs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    hypothesis_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("hypotheses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("snapshots.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    settings_workload: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    baseline_observations: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    fault_observations: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    activation_check: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    cleanup_state: Mapped[str] = mapped_column(String(100), nullable=False)
    outcome: Mapped[ExperimentOutcome] = mapped_column(
        SAEnum(
            ExperimentOutcome,
            name="experiment_outcome_enum",
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
            native_enum=True,
        ),
        nullable=False,
    )
    artifact_refs: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="experiment_runs")
    hypothesis: Mapped["Hypothesis"] = relationship(back_populates="experiment_runs")
    snapshot: Mapped["Snapshot"] = relationship(back_populates="experiment_runs")


class RiskPrediction(Base):
    """Commit-level baseline defect risk prediction produced by Model A."""

    __tablename__ = "risk_predictions"
    __table_args__ = (
        CheckConstraint("scope = 'commit_defect_baseline'", name="ck_risk_predictions_scope"),
        CheckConstraint("score >= 0.0 AND score <= 1.0", name="ck_risk_predictions_score_range"),
        CheckConstraint(
            "threshold >= 0.0 AND threshold <= 1.0",
            name="ck_risk_predictions_threshold_range",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("snapshots.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    commit_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    model_version: Mapped[str] = mapped_column(String(100), nullable=False)
    feature_set: Mapped[str] = mapped_column(String(100), nullable=False)
    features: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    score: Mapped[float] = mapped_column(Float, nullable=False)
    threshold: Mapped[float] = mapped_column(Float, nullable=False)
    predicted_label: Mapped[str] = mapped_column(String(100), nullable=False)
    scope: Mapped[str] = mapped_column(String(64), nullable=False, default=RISK_PREDICTION_SCOPE)

    project: Mapped["Project"] = relationship(back_populates="risk_predictions")
    snapshot: Mapped["Snapshot"] = relationship(back_populates="risk_predictions")
