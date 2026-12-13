"""FastAPI application and /api/v1 endpoints for the FailureLens backend."""

from typing import TypeVar
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import or_, select, text
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.database import get_db
from app.errors import AppError, register_exception_handlers
from app.models import (
    Analysis,
    ChangeSet,
    Component,
    ComponentRelationship,
    ExperimentOutcome,
    ExperimentRun,
    Hypothesis,
    Project,
    RiskPrediction,
    Snapshot,
)
from app.schemas import (
    AnalysisBundleCreate,
    AnalysisResponse,
    ChangeSetResponse,
    ComponentRelationshipResponse,
    ComponentResponse,
    ExperimentRunCreate,
    ExperimentRunResponse,
    HypothesisCreate,
    HypothesisResponse,
    ProjectCreate,
    ProjectResponse,
    RiskPredictionCreate,
    RiskPredictionResponse,
    SnapshotResponse,
)

TModel = TypeVar("TModel")


def create_app() -> FastAPI:
    """Create and configure the FailureLens FastAPI application."""
    application = FastAPI(
        title="FailureLens Backend API",
        version="0.1.0",
        description="Persistent storage and REST API (/api/v1) for FailureLens.",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(application)
    application.include_router(api_v1_router, prefix="/api/v1")
    return application


api_v1_router = APIRouter()


# ---------------------------------------------------------------------------
# Reference & Ownership Validation Helpers
# ---------------------------------------------------------------------------


def _get_or_404(db: Session, model: type[TModel], entity_id: UUID, entity_name: str) -> TModel:
    entity = db.get(model, entity_id)
    if entity is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
            message=f"{entity_name} '{entity_id}' was not found.",
            details=[{"entity": entity_name, "id": str(entity_id)}],
        )
    return entity


def _require_project(db: Session, project_id: UUID) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_REFERENCE",
            message=f"Project '{project_id}' does not exist.",
            details=[{"field": "project_id", "value": str(project_id)}],
        )
    return project


def _require_entity_in_project(
    db: Session,
    model: type[TModel],
    entity_id: UUID,
    *,
    expected_project_id: UUID,
    entity_name: str,
    field_name: str,
) -> TModel:
    entity = db.get(model, entity_id)
    if entity is None:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_REFERENCE",
            message=f"{entity_name} '{entity_id}' does not exist.",
            details=[{"field": field_name, "value": str(entity_id)}],
        )
    if getattr(entity, "project_id") != expected_project_id:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="CROSS_PROJECT_REFERENCE",
            message=(
                f"{entity_name} '{entity_id}' belongs to project '{getattr(entity, 'project_id')}', "
                f"not '{expected_project_id}'."
            ),
            details=[
                {
                    "field": field_name,
                    "value": str(entity_id),
                    "expected_project_id": str(expected_project_id),
                    "actual_project_id": str(getattr(entity, "project_id")),
                }
            ],
        )
    return entity


def _build_analysis_response(db: Session, analysis: Analysis) -> AnalysisResponse:
    component_ids = [component.id for component in analysis.components]
    relationships: list[ComponentRelationship] = []
    if component_ids:
        relationships = list(
            db.scalars(
                select(ComponentRelationship).where(
                    ComponentRelationship.project_id == analysis.project_id,
                    or_(
                        ComponentRelationship.source_component_id.in_(component_ids),
                        ComponentRelationship.target_component_id.in_(component_ids),
                    ),
                )
            ).all()
        )

    return AnalysisResponse(
        id=analysis.id,
        project_id=analysis.project_id,
        change_set_id=analysis.change_set_id,
        snapshot_id=analysis.snapshot_id,
        reasons=analysis.reasons,
        warnings=analysis.warnings,
        created_at=analysis.created_at,
        change_set=ChangeSetResponse.model_validate(analysis.change_set),
        snapshot=SnapshotResponse.model_validate(analysis.snapshot),
        components=[ComponentResponse.model_validate(c) for c in analysis.components],
        relationships=[ComponentRelationshipResponse.model_validate(r) for r in relationships],
        hypotheses=[HypothesisResponse.model_validate(h) for h in analysis.hypotheses],
    )


# ---------------------------------------------------------------------------
# Health Check
# ---------------------------------------------------------------------------


@api_v1_router.get("/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    """Verify API availability and active database connectivity."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


# ---------------------------------------------------------------------------
# Projects & Project Sub-Resources
# ---------------------------------------------------------------------------


@api_v1_router.post(
    "/projects",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Projects"],
)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)) -> Project:
    project = Project(name=payload.name, repo_url=payload.repo_url)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@api_v1_router.get("/projects", response_model=list[ProjectResponse], tags=["Projects"])
def list_projects(db: Session = Depends(get_db)) -> list[Project]:
    return list(db.scalars(select(Project).order_by(Project.created_at.desc())).all())


@api_v1_router.get("/projects/{project_id}", response_model=ProjectResponse, tags=["Projects"])
def get_project(project_id: UUID, db: Session = Depends(get_db)) -> Project:
    return _get_or_404(db, Project, project_id, "Project")


@api_v1_router.get(
    "/projects/{project_id}/components",
    response_model=list[ComponentResponse],
    tags=["Projects"],
)
def list_project_components(project_id: UUID, db: Session = Depends(get_db)) -> list[Component]:
    _get_or_404(db, Project, project_id, "Project")
    return list(
        db.scalars(
            select(Component)
            .where(Component.project_id == project_id)
            .order_by(Component.name.asc())
        ).all()
    )


@api_v1_router.get(
    "/projects/{project_id}/component_relationships",
    response_model=list[ComponentRelationshipResponse],
    tags=["Projects"],
)
def list_project_component_relationships(
    project_id: UUID, db: Session = Depends(get_db)
) -> list[ComponentRelationship]:
    _get_or_404(db, Project, project_id, "Project")
    return list(
        db.scalars(
            select(ComponentRelationship).where(ComponentRelationship.project_id == project_id)
        ).all()
    )


@api_v1_router.get(
    "/projects/{project_id}/snapshots",
    response_model=list[SnapshotResponse],
    tags=["Projects"],
)
def list_project_snapshots(
    project_id: UUID,
    commit_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[Snapshot]:
    _get_or_404(db, Project, project_id, "Project")
    stmt = select(Snapshot).where(Snapshot.project_id == project_id)
    if commit_id is not None:
        stmt = stmt.where(Snapshot.commit_id == commit_id)
    return list(db.scalars(stmt).all())


@api_v1_router.get(
    "/projects/{project_id}/change_sets",
    response_model=list[ChangeSetResponse],
    tags=["Projects"],
)
def list_project_change_sets(project_id: UUID, db: Session = Depends(get_db)) -> list[ChangeSet]:
    _get_or_404(db, Project, project_id, "Project")
    return list(db.scalars(select(ChangeSet).where(ChangeSet.project_id == project_id)).all())


# ---------------------------------------------------------------------------
# Atomic Analysis Bundle Endpoint & Analysis Queries
# ---------------------------------------------------------------------------


@api_v1_router.post(
    "/analyses",
    response_model=AnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Analyses"],
)
def create_analysis_bundle(
    payload: AnalysisBundleCreate,
    db: Session = Depends(get_db),
) -> AnalysisResponse:
    """Persist ChangeSet, Snapshot, Components, Relationships, Analysis, and optional
    Hypotheses in one atomic database transaction. Any failure rolls back completely.
    """
    try:
        project = _require_project(db, payload.project_id)

        # 1. Resolve or create ChangeSet
        if payload.change_set_id is not None:
            change_set = _require_entity_in_project(
                db,
                ChangeSet,
                payload.change_set_id,
                expected_project_id=project.id,
                entity_name="ChangeSet",
                field_name="change_set_id",
            )
        else:
            assert payload.change_set is not None
            change_set = ChangeSet(
                project_id=project.id,
                base_commit=payload.change_set.base_commit,
                head_commit=payload.change_set.head_commit,
                changed_files=payload.change_set.changed_files,
                change_kind=payload.change_set.change_kind,
                diff_details=payload.change_set.diff_details,
            )
            db.add(change_set)

        # 2. Resolve or create Snapshot
        if payload.snapshot_id is not None:
            snapshot = _require_entity_in_project(
                db,
                Snapshot,
                payload.snapshot_id,
                expected_project_id=project.id,
                entity_name="Snapshot",
                field_name="snapshot_id",
            )
        else:
            assert payload.snapshot is not None
            snapshot = Snapshot(
                project_id=project.id,
                commit_id=payload.snapshot.commit_id,
                config=payload.snapshot.config,
                missing_fields=payload.snapshot.missing_fields,
            )
            db.add(snapshot)

        # 3. Upsert bundle Components within the project
        existing_components = list(
            db.scalars(select(Component).where(Component.project_id == project.id)).all()
        )
        components_by_name: dict[str, Component] = {c.name: c for c in existing_components}
        bundle_components: list[Component] = []

        for comp_in in payload.components:
            existing_comp = components_by_name.get(comp_in.name)
            if existing_comp is not None:
                existing_comp.path_mapping = comp_in.path_mapping
                bundle_components.append(existing_comp)
            else:
                new_comp = Component(
                    project_id=project.id,
                    name=comp_in.name,
                    path_mapping=comp_in.path_mapping,
                )
                db.add(new_comp)
                components_by_name[comp_in.name] = new_comp
                bundle_components.append(new_comp)

        db.flush()

        def resolve_component(
            *,
            comp_name: str | None,
            comp_id: UUID | None,
            field_prefix: str,
        ) -> Component:
            if comp_id is not None:
                return _require_entity_in_project(
                    db,
                    Component,
                    comp_id,
                    expected_project_id=project.id,
                    entity_name="Component",
                    field_name=f"{field_prefix}_id",
                )
            assert comp_name is not None
            comp = components_by_name.get(comp_name)
            if comp is None:
                raise AppError(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    code="INVALID_REFERENCE",
                    message=(
                        f"Component '{comp_name}' was not found in this bundle "
                        f"or project '{project.id}'."
                    ),
                    details=[{"field": f"{field_prefix}_name", "value": comp_name}],
                )
            return comp

        # 4. Upsert ComponentRelationships
        for idx, rel_in in enumerate(payload.relationships):
            source_comp = resolve_component(
                comp_name=rel_in.source_component_name,
                comp_id=rel_in.source_component_id,
                field_prefix=f"relationships[{idx}].source_component",
            )
            target_comp = resolve_component(
                comp_name=rel_in.target_component_name,
                comp_id=rel_in.target_component_id,
                field_prefix=f"relationships[{idx}].target_component",
            )

            existing_rel = db.scalar(
                select(ComponentRelationship).where(
                    ComponentRelationship.project_id == project.id,
                    ComponentRelationship.source_component_id == source_comp.id,
                    ComponentRelationship.target_component_id == target_comp.id,
                    ComponentRelationship.relation_type == rel_in.relation_type,
                )
            )
            if existing_rel is not None:
                existing_rel.provenance = rel_in.provenance
            else:
                db.add(
                    ComponentRelationship(
                        project_id=project.id,
                        source_component_id=source_comp.id,
                        target_component_id=target_comp.id,
                        relation_type=rel_in.relation_type,
                        provenance=rel_in.provenance,
                    )
                )

        # 5. Resolve affected components for analysis_components join table
        affected_components: list[Component] = []
        seen_affected_ids: set[UUID] = set()

        if payload.affected_component_names or payload.affected_component_ids:
            for idx, comp_name in enumerate(payload.affected_component_names):
                comp = resolve_component(
                    comp_name=comp_name,
                    comp_id=None,
                    field_prefix=f"affected_component_names[{idx}]",
                )
                if comp.id not in seen_affected_ids:
                    affected_components.append(comp)
                    seen_affected_ids.add(comp.id)

            for idx, comp_id in enumerate(payload.affected_component_ids):
                comp = _require_entity_in_project(
                    db,
                    Component,
                    comp_id,
                    expected_project_id=project.id,
                    entity_name="Component",
                    field_name=f"affected_component_ids[{idx}]",
                )
                if comp.id not in seen_affected_ids:
                    affected_components.append(comp)
                    seen_affected_ids.add(comp.id)
        else:
            for comp in bundle_components:
                if comp.id not in seen_affected_ids:
                    affected_components.append(comp)
                    seen_affected_ids.add(comp.id)

        # 6. Create Analysis
        analysis = Analysis(
            project_id=project.id,
            change_set_id=change_set.id,
            snapshot_id=snapshot.id,
            reasons=payload.reasons,
            warnings=payload.warnings,
            components=affected_components,
        )
        db.add(analysis)
        db.flush()

        # 7. Create optional initial Hypotheses
        for idx, hyp_in in enumerate(payload.hypotheses):
            comp = resolve_component(
                comp_name=hyp_in.component_name,
                comp_id=hyp_in.component_id,
                field_prefix=f"hypotheses[{idx}].component",
            )
            db.add(
                Hypothesis(
                    project_id=project.id,
                    analysis_id=analysis.id,
                    component_id=comp.id,
                    scenario=hyp_in.scenario,
                    conditions=hyp_in.conditions,
                    source=hyp_in.source,
                    proposed_test=hyp_in.proposed_test,
                )
            )

        db.commit()
    except Exception:
        db.rollback()
        raise

    loaded = db.scalar(
        select(Analysis)
        .options(
            selectinload(Analysis.change_set),
            selectinload(Analysis.snapshot),
            selectinload(Analysis.components),
            selectinload(Analysis.hypotheses),
        )
        .where(Analysis.id == analysis.id)
    )
    assert loaded is not None
    return _build_analysis_response(db, loaded)


@api_v1_router.get("/analyses", response_model=list[AnalysisResponse], tags=["Analyses"])
def list_analyses(
    project_id: UUID | None = Query(default=None),
    change_set_id: UUID | None = Query(default=None),
    snapshot_id: UUID | None = Query(default=None),
    commit_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[AnalysisResponse]:
    stmt = (
        select(Analysis)
        .options(
            selectinload(Analysis.change_set),
            selectinload(Analysis.snapshot),
            selectinload(Analysis.components),
            selectinload(Analysis.hypotheses),
        )
        .order_by(Analysis.created_at.desc())
    )
    if project_id is not None:
        stmt = stmt.where(Analysis.project_id == project_id)
    if change_set_id is not None:
        stmt = stmt.where(Analysis.change_set_id == change_set_id)
    if snapshot_id is not None:
        stmt = stmt.where(Analysis.snapshot_id == snapshot_id)
    if commit_id is not None:
        stmt = stmt.join(Analysis.snapshot).where(Snapshot.commit_id == commit_id)

    analyses = list(db.scalars(stmt).all())
    return [_build_analysis_response(db, analysis) for analysis in analyses]


@api_v1_router.get("/analyses/{analysis_id}", response_model=AnalysisResponse, tags=["Analyses"])
def get_analysis(analysis_id: UUID, db: Session = Depends(get_db)) -> AnalysisResponse:
    analysis = db.scalar(
        select(Analysis)
        .options(
            selectinload(Analysis.change_set),
            selectinload(Analysis.snapshot),
            selectinload(Analysis.components),
            selectinload(Analysis.hypotheses),
        )
        .where(Analysis.id == analysis_id)
    )
    if analysis is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
            message=f"Analysis '{analysis_id}' was not found.",
            details=[{"entity": "Analysis", "id": str(analysis_id)}],
        )
    return _build_analysis_response(db, analysis)


# ---------------------------------------------------------------------------
# Hypotheses
# ---------------------------------------------------------------------------


@api_v1_router.post(
    "/hypotheses",
    response_model=HypothesisResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Hypotheses"],
)
def create_hypothesis(payload: HypothesisCreate, db: Session = Depends(get_db)) -> Hypothesis:
    project = _require_project(db, payload.project_id)
    _require_entity_in_project(
        db,
        Analysis,
        payload.analysis_id,
        expected_project_id=project.id,
        entity_name="Analysis",
        field_name="analysis_id",
    )
    _require_entity_in_project(
        db,
        Component,
        payload.component_id,
        expected_project_id=project.id,
        entity_name="Component",
        field_name="component_id",
    )

    hypothesis = Hypothesis(
        project_id=project.id,
        analysis_id=payload.analysis_id,
        component_id=payload.component_id,
        scenario=payload.scenario,
        conditions=payload.conditions,
        source=payload.source,
        proposed_test=payload.proposed_test,
    )
    db.add(hypothesis)
    db.commit()
    db.refresh(hypothesis)
    return hypothesis


@api_v1_router.get("/hypotheses", response_model=list[HypothesisResponse], tags=["Hypotheses"])
def list_hypotheses(
    project_id: UUID | None = Query(default=None),
    analysis_id: UUID | None = Query(default=None),
    component_id: UUID | None = Query(default=None),
    source: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[Hypothesis]:
    stmt = select(Hypothesis)
    if project_id is not None:
        stmt = stmt.where(Hypothesis.project_id == project_id)
    if analysis_id is not None:
        stmt = stmt.where(Hypothesis.analysis_id == analysis_id)
    if component_id is not None:
        stmt = stmt.where(Hypothesis.component_id == component_id)
    if source is not None:
        stmt = stmt.where(Hypothesis.source == source)
    return list(db.scalars(stmt).all())


@api_v1_router.get(
    "/hypotheses/{hypothesis_id}", response_model=HypothesisResponse, tags=["Hypotheses"]
)
def get_hypothesis(hypothesis_id: UUID, db: Session = Depends(get_db)) -> Hypothesis:
    return _get_or_404(db, Hypothesis, hypothesis_id, "Hypothesis")


# ---------------------------------------------------------------------------
# Experiment Runs
# ---------------------------------------------------------------------------


@api_v1_router.post(
    "/experiment_runs",
    response_model=ExperimentRunResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Experiment Runs"],
)
def create_experiment_run(
    payload: ExperimentRunCreate, db: Session = Depends(get_db)
) -> ExperimentRun:
    project = _require_project(db, payload.project_id)
    _require_entity_in_project(
        db,
        Hypothesis,
        payload.hypothesis_id,
        expected_project_id=project.id,
        entity_name="Hypothesis",
        field_name="hypothesis_id",
    )
    _require_entity_in_project(
        db,
        Snapshot,
        payload.snapshot_id,
        expected_project_id=project.id,
        entity_name="Snapshot",
        field_name="snapshot_id",
    )

    experiment_run = ExperimentRun(
        project_id=project.id,
        hypothesis_id=payload.hypothesis_id,
        snapshot_id=payload.snapshot_id,
        settings_workload=payload.settings_workload,
        baseline_observations=payload.baseline_observations,
        fault_observations=payload.fault_observations,
        activation_check=payload.activation_check,
        cleanup_state=payload.cleanup_state,
        outcome=payload.outcome,
        artifact_refs=payload.artifact_refs,
    )
    db.add(experiment_run)
    db.commit()
    db.refresh(experiment_run)
    return experiment_run


@api_v1_router.get(
    "/experiment_runs",
    response_model=list[ExperimentRunResponse],
    tags=["Experiment Runs"],
)
def list_experiment_runs(
    project_id: UUID | None = Query(default=None),
    hypothesis_id: UUID | None = Query(default=None),
    snapshot_id: UUID | None = Query(default=None),
    analysis_id: UUID | None = Query(default=None),
    outcome: ExperimentOutcome | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ExperimentRun]:
    stmt = select(ExperimentRun)
    if project_id is not None:
        stmt = stmt.where(ExperimentRun.project_id == project_id)
    if hypothesis_id is not None:
        stmt = stmt.where(ExperimentRun.hypothesis_id == hypothesis_id)
    if snapshot_id is not None:
        stmt = stmt.where(ExperimentRun.snapshot_id == snapshot_id)
    if analysis_id is not None:
        stmt = stmt.join(ExperimentRun.hypothesis).where(Hypothesis.analysis_id == analysis_id)
    if outcome is not None:
        stmt = stmt.where(ExperimentRun.outcome == outcome)
    return list(db.scalars(stmt).all())


@api_v1_router.get(
    "/experiment_runs/{experiment_run_id}",
    response_model=ExperimentRunResponse,
    tags=["Experiment Runs"],
)
def get_experiment_run(experiment_run_id: UUID, db: Session = Depends(get_db)) -> ExperimentRun:
    return _get_or_404(db, ExperimentRun, experiment_run_id, "ExperimentRun")


# ---------------------------------------------------------------------------
# Risk Predictions
# ---------------------------------------------------------------------------


@api_v1_router.post(
    "/risk_predictions",
    response_model=RiskPredictionResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Risk Predictions"],
)
def create_risk_prediction(
    payload: RiskPredictionCreate, db: Session = Depends(get_db)
) -> RiskPrediction:
    project = _require_project(db, payload.project_id)
    snapshot = _require_entity_in_project(
        db,
        Snapshot,
        payload.snapshot_id,
        expected_project_id=project.id,
        entity_name="Snapshot",
        field_name="snapshot_id",
    )

    if snapshot.commit_id != payload.commit_id:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="COMMIT_MISMATCH",
            message=(
                f"Risk prediction commit_id '{payload.commit_id}' does not match "
                f"snapshot '{snapshot.id}' commit_id '{snapshot.commit_id}'."
            ),
            details=[
                {
                    "field": "commit_id",
                    "value": payload.commit_id,
                    "snapshot_commit_id": snapshot.commit_id,
                }
            ],
        )

    risk_prediction = RiskPrediction(
        project_id=project.id,
        snapshot_id=snapshot.id,
        commit_id=payload.commit_id,
        model_version=payload.model_version,
        feature_set=payload.feature_set,
        features=payload.features,
        score=payload.score,
        threshold=payload.threshold,
        predicted_label=payload.predicted_label,
        scope=payload.scope,
    )
    db.add(risk_prediction)
    db.commit()
    db.refresh(risk_prediction)
    return risk_prediction


@api_v1_router.get(
    "/risk_predictions",
    response_model=list[RiskPredictionResponse],
    tags=["Risk Predictions"],
)
def list_risk_predictions(
    project_id: UUID | None = Query(default=None),
    snapshot_id: UUID | None = Query(default=None),
    commit_id: str | None = Query(default=None),
    model_version: str | None = Query(default=None),
    predicted_label: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[RiskPrediction]:
    stmt = select(RiskPrediction)
    if project_id is not None:
        stmt = stmt.where(RiskPrediction.project_id == project_id)
    if snapshot_id is not None:
        stmt = stmt.where(RiskPrediction.snapshot_id == snapshot_id)
    if commit_id is not None:
        stmt = stmt.where(RiskPrediction.commit_id == commit_id)
    if model_version is not None:
        stmt = stmt.where(RiskPrediction.model_version == model_version)
    if predicted_label is not None:
        stmt = stmt.where(RiskPrediction.predicted_label == predicted_label)
    return list(db.scalars(stmt).all())


@api_v1_router.get(
    "/risk_predictions/{risk_prediction_id}",
    response_model=RiskPredictionResponse,
    tags=["Risk Predictions"],
)
def get_risk_prediction(
    risk_prediction_id: UUID, db: Session = Depends(get_db)
) -> RiskPrediction:
    return _get_or_404(db, RiskPrediction, risk_prediction_id, "RiskPrediction")


app = create_app()
