"""Strict Pydantic v2 request and response schemas for the FailureLens API."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models import ExperimentOutcome


class StrictRequestModel(BaseModel):
    """Base schema for all inbound API payloads; rejects unknown fields."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ResponseModel(BaseModel):
    """Base schema for outbound API responses mapped from SQLAlchemy ORM models."""

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------------------
# Projects
# ---------------------------------------------------------------------------


class ProjectCreate(StrictRequestModel):
    name: str = Field(..., min_length=1, max_length=255)
    repo_url: str = Field(..., min_length=1, max_length=1024)


class ProjectResponse(ResponseModel):
    id: UUID
    name: str
    repo_url: str
    created_at: datetime


# ---------------------------------------------------------------------------
# Components & Component Relationships
# ---------------------------------------------------------------------------


class ComponentInput(StrictRequestModel):
    name: str = Field(..., min_length=1, max_length=255)
    path_mapping: dict[str, Any]


class ComponentResponse(ResponseModel):
    id: UUID
    project_id: UUID
    name: str
    path_mapping: dict[str, Any]


class ComponentRelationshipInput(StrictRequestModel):
    source_component_name: str | None = Field(default=None, min_length=1, max_length=255)
    source_component_id: UUID | None = None
    target_component_name: str | None = Field(default=None, min_length=1, max_length=255)
    target_component_id: UUID | None = None
    relation_type: str = Field(..., min_length=1, max_length=100)
    provenance: str = Field(..., min_length=1, max_length=255)

    @model_validator(mode="after")
    def validate_endpoints(self) -> "ComponentRelationshipInput":
        if bool(self.source_component_name) == bool(self.source_component_id):
            raise ValueError(
                "Provide exactly one of 'source_component_name' or 'source_component_id'."
            )
        if bool(self.target_component_name) == bool(self.target_component_id):
            raise ValueError(
                "Provide exactly one of 'target_component_name' or 'target_component_id'."
            )
        return self


class ComponentRelationshipResponse(ResponseModel):
    id: UUID
    project_id: UUID
    source_component_id: UUID
    target_component_id: UUID
    relation_type: str
    provenance: str


# ---------------------------------------------------------------------------
# ChangeSets & Snapshots
# ---------------------------------------------------------------------------


class ChangeSetInput(StrictRequestModel):
    base_commit: str = Field(..., min_length=1, max_length=64)
    head_commit: str = Field(..., min_length=1, max_length=64)
    changed_files: list[Any]
    change_kind: str = Field(..., min_length=1, max_length=100)
    diff_details: dict[str, Any]


class ChangeSetResponse(ResponseModel):
    id: UUID
    project_id: UUID
    base_commit: str
    head_commit: str
    changed_files: list[Any]
    change_kind: str
    diff_details: dict[str, Any]


class SnapshotInput(StrictRequestModel):
    commit_id: str = Field(..., min_length=1, max_length=64)
    config: dict[str, Any]
    missing_fields: list[str]


class SnapshotResponse(ResponseModel):
    id: UUID
    project_id: UUID
    commit_id: str
    config: dict[str, Any]
    missing_fields: list[str]


# ---------------------------------------------------------------------------
# Hypotheses
# ---------------------------------------------------------------------------


class BundleHypothesisInput(StrictRequestModel):
    component_name: str | None = Field(default=None, min_length=1, max_length=255)
    component_id: UUID | None = None
    scenario: str = Field(..., min_length=1)
    conditions: dict[str, Any]
    source: str = Field(..., min_length=1, max_length=100)
    proposed_test: dict[str, Any]

    @model_validator(mode="after")
    def validate_component_ref(self) -> "BundleHypothesisInput":
        if bool(self.component_name) == bool(self.component_id):
            raise ValueError("Provide exactly one of 'component_name' or 'component_id'.")
        return self


class HypothesisCreate(StrictRequestModel):
    project_id: UUID
    analysis_id: UUID
    component_id: UUID
    scenario: str = Field(..., min_length=1)
    conditions: dict[str, Any]
    source: str = Field(..., min_length=1, max_length=100)
    proposed_test: dict[str, Any]


class HypothesisResponse(ResponseModel):
    id: UUID
    project_id: UUID
    analysis_id: UUID
    component_id: UUID
    scenario: str
    conditions: dict[str, Any]
    source: str
    proposed_test: dict[str, Any]


# ---------------------------------------------------------------------------
# Atomic Analysis Bundle & Analysis Read Views
# ---------------------------------------------------------------------------


class AnalysisBundleCreate(StrictRequestModel):
    project_id: UUID
    change_set: ChangeSetInput | None = None
    change_set_id: UUID | None = None
    snapshot: SnapshotInput | None = None
    snapshot_id: UUID | None = None
    components: list[ComponentInput] = Field(default_factory=list)
    relationships: list[ComponentRelationshipInput] = Field(default_factory=list)
    affected_component_names: list[str] = Field(default_factory=list)
    affected_component_ids: list[UUID] = Field(default_factory=list)
    reasons: list[Any]
    warnings: list[Any] = Field(default_factory=list)
    hypotheses: list[BundleHypothesisInput] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_bundle_references(self) -> "AnalysisBundleCreate":
        if bool(self.change_set) == bool(self.change_set_id):
            raise ValueError("Provide exactly one of 'change_set' or 'change_set_id'.")
        if bool(self.snapshot) == bool(self.snapshot_id):
            raise ValueError("Provide exactly one of 'snapshot' or 'snapshot_id'.")
        seen_names: set[str] = set()
        for comp in self.components:
            if comp.name in seen_names:
                raise ValueError(f"Duplicate component name '{comp.name}' in bundle.")
            seen_names.add(comp.name)
        return self


class AnalysisResponse(ResponseModel):
    id: UUID
    project_id: UUID
    change_set_id: UUID
    snapshot_id: UUID
    reasons: list[Any]
    warnings: list[Any]
    created_at: datetime
    change_set: ChangeSetResponse
    snapshot: SnapshotResponse
    components: list[ComponentResponse]
    relationships: list[ComponentRelationshipResponse] = Field(default_factory=list)
    hypotheses: list[HypothesisResponse] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Experiment Runs
# ---------------------------------------------------------------------------


class ExperimentRunCreate(StrictRequestModel):
    project_id: UUID
    hypothesis_id: UUID
    snapshot_id: UUID
    settings_workload: dict[str, Any]
    baseline_observations: dict[str, Any]
    fault_observations: dict[str, Any]
    activation_check: dict[str, Any]
    cleanup_state: str = Field(..., min_length=1, max_length=100)
    outcome: ExperimentOutcome
    artifact_refs: dict[str, Any]


class ExperimentRunResponse(ResponseModel):
    id: UUID
    project_id: UUID
    hypothesis_id: UUID
    snapshot_id: UUID
    settings_workload: dict[str, Any]
    baseline_observations: dict[str, Any]
    fault_observations: dict[str, Any]
    activation_check: dict[str, Any]
    cleanup_state: str
    outcome: ExperimentOutcome
    artifact_refs: dict[str, Any]


# ---------------------------------------------------------------------------
# Risk Predictions
# ---------------------------------------------------------------------------


class RiskPredictionCreate(StrictRequestModel):
    project_id: UUID
    snapshot_id: UUID
    commit_id: str = Field(..., min_length=1, max_length=64)
    model_version: str = Field(..., min_length=1, max_length=100)
    feature_set: str = Field(..., min_length=1, max_length=100)
    features: dict[str, Any]
    score: float = Field(..., ge=0.0, le=1.0)
    threshold: float = Field(..., ge=0.0, le=1.0)
    predicted_label: str = Field(..., min_length=1, max_length=100)
    scope: Literal["commit_defect_baseline"]


class RiskPredictionResponse(ResponseModel):
    id: UUID
    project_id: UUID
    snapshot_id: UUID
    commit_id: str
    model_version: str
    feature_set: str
    features: dict[str, Any]
    score: float
    threshold: float
    predicted_label: str
    scope: Literal["commit_defect_baseline"]
