"""Initial FailureLens schema

Revision ID: 20261212_0001
Revises:
Create Date: 2026-12-12 19:05:00
"""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "20261212_0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


experiment_outcome_enum = postgresql.ENUM(
    "observed",
    "not_observed",
    "inconclusive",
    "not_run",
    name="experiment_outcome_enum",
    create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()
    experiment_outcome_enum.create(bind, checkfirst=True)

    # 1. projects
    op.create_table(
        "projects",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("repo_url", sa.String(length=1024), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    # 2. components
    op.create_table(
        "components",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("path_mapping", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "name", name="uq_components_project_name"),
    )
    op.create_index("ix_components_project_id", "components", ["project_id"], unique=False)

    # 3. component_relationships
    op.create_table(
        "component_relationships",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("source_component_id", sa.Uuid(), nullable=False),
        sa.Column("target_component_id", sa.Uuid(), nullable=False),
        sa.Column("relation_type", sa.String(length=100), nullable=False),
        sa.Column("provenance", sa.String(length=255), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["source_component_id"], ["components.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["target_component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "project_id",
            "source_component_id",
            "target_component_id",
            "relation_type",
            name="uq_component_relationships_edge",
        ),
    )
    op.create_index(
        "ix_component_relationships_project_id",
        "component_relationships",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        "ix_component_relationships_source_component_id",
        "component_relationships",
        ["source_component_id"],
        unique=False,
    )
    op.create_index(
        "ix_component_relationships_target_component_id",
        "component_relationships",
        ["target_component_id"],
        unique=False,
    )

    # 4. change_sets
    op.create_table(
        "change_sets",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("base_commit", sa.String(length=64), nullable=False),
        sa.Column("head_commit", sa.String(length=64), nullable=False),
        sa.Column("changed_files", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("change_kind", sa.String(length=100), nullable=False),
        sa.Column("diff_details", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_change_sets_project_id", "change_sets", ["project_id"], unique=False)

    # 5. snapshots
    op.create_table(
        "snapshots",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("commit_id", sa.String(length=64), nullable=False),
        sa.Column("config", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("missing_fields", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_snapshots_project_id", "snapshots", ["project_id"], unique=False)
    op.create_index("ix_snapshots_commit_id", "snapshots", ["commit_id"], unique=False)

    # 6. analyses
    op.create_table(
        "analyses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("change_set_id", sa.Uuid(), nullable=False),
        sa.Column("snapshot_id", sa.Uuid(), nullable=False),
        sa.Column("reasons", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("warnings", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["change_set_id"], ["change_sets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["snapshot_id"], ["snapshots.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_analyses_project_id", "analyses", ["project_id"], unique=False)
    op.create_index("ix_analyses_change_set_id", "analyses", ["change_set_id"], unique=False)
    op.create_index("ix_analyses_snapshot_id", "analyses", ["snapshot_id"], unique=False)

    # 6b. analysis_components join table
    op.create_table(
        "analysis_components",
        sa.Column("analysis_id", sa.Uuid(), nullable=False),
        sa.Column("component_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["analysis_id"], ["analyses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("analysis_id", "component_id"),
    )

    # 7. hypotheses
    op.create_table(
        "hypotheses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("analysis_id", sa.Uuid(), nullable=False),
        sa.Column("component_id", sa.Uuid(), nullable=False),
        sa.Column("scenario", sa.Text(), nullable=False),
        sa.Column("conditions", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("source", sa.String(length=100), nullable=False),
        sa.Column("proposed_test", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["analysis_id"], ["analyses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["component_id"], ["components.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_hypotheses_project_id", "hypotheses", ["project_id"], unique=False)
    op.create_index("ix_hypotheses_analysis_id", "hypotheses", ["analysis_id"], unique=False)
    op.create_index("ix_hypotheses_component_id", "hypotheses", ["component_id"], unique=False)

    # 8. experiment_runs
    op.create_table(
        "experiment_runs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("hypothesis_id", sa.Uuid(), nullable=False),
        sa.Column("snapshot_id", sa.Uuid(), nullable=False),
        sa.Column("settings_workload", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "baseline_observations", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("fault_observations", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("activation_check", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("cleanup_state", sa.String(length=100), nullable=False),
        sa.Column("outcome", experiment_outcome_enum, nullable=False),
        sa.Column("artifact_refs", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["hypothesis_id"], ["hypotheses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["snapshot_id"], ["snapshots.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_experiment_runs_project_id", "experiment_runs", ["project_id"], unique=False)
    op.create_index(
        "ix_experiment_runs_hypothesis_id", "experiment_runs", ["hypothesis_id"], unique=False
    )
    op.create_index(
        "ix_experiment_runs_snapshot_id", "experiment_runs", ["snapshot_id"], unique=False
    )

    # 9. risk_predictions
    op.create_table(
        "risk_predictions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("snapshot_id", sa.Uuid(), nullable=False),
        sa.Column("commit_id", sa.String(length=64), nullable=False),
        sa.Column("model_version", sa.String(length=100), nullable=False),
        sa.Column("feature_set", sa.String(length=100), nullable=False),
        sa.Column("features", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("score", sa.Float(), nullable=False),
        sa.Column("threshold", sa.Float(), nullable=False),
        sa.Column("predicted_label", sa.String(length=100), nullable=False),
        sa.Column("scope", sa.String(length=64), nullable=False),
        sa.CheckConstraint("scope = 'commit_defect_baseline'", name="ck_risk_predictions_scope"),
        sa.CheckConstraint(
            "score >= 0.0 AND score <= 1.0", name="ck_risk_predictions_score_range"
        ),
        sa.CheckConstraint(
            "threshold >= 0.0 AND threshold <= 1.0",
            name="ck_risk_predictions_threshold_range",
        ),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["snapshot_id"], ["snapshots.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_risk_predictions_project_id", "risk_predictions", ["project_id"], unique=False
    )
    op.create_index(
        "ix_risk_predictions_snapshot_id", "risk_predictions", ["snapshot_id"], unique=False
    )
    op.create_index(
        "ix_risk_predictions_commit_id", "risk_predictions", ["commit_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_risk_predictions_commit_id", table_name="risk_predictions")
    op.drop_index("ix_risk_predictions_snapshot_id", table_name="risk_predictions")
    op.drop_index("ix_risk_predictions_project_id", table_name="risk_predictions")
    op.drop_table("risk_predictions")

    op.drop_index("ix_experiment_runs_snapshot_id", table_name="experiment_runs")
    op.drop_index("ix_experiment_runs_hypothesis_id", table_name="experiment_runs")
    op.drop_index("ix_experiment_runs_project_id", table_name="experiment_runs")
    op.drop_table("experiment_runs")

    op.drop_index("ix_hypotheses_component_id", table_name="hypotheses")
    op.drop_index("ix_hypotheses_analysis_id", table_name="hypotheses")
    op.drop_index("ix_hypotheses_project_id", table_name="hypotheses")
    op.drop_table("hypotheses")

    op.drop_table("analysis_components")

    op.drop_index("ix_analyses_snapshot_id", table_name="analyses")
    op.drop_index("ix_analyses_change_set_id", table_name="analyses")
    op.drop_index("ix_analyses_project_id", table_name="analyses")
    op.drop_table("analyses")

    op.drop_index("ix_snapshots_commit_id", table_name="snapshots")
    op.drop_index("ix_snapshots_project_id", table_name="snapshots")
    op.drop_table("snapshots")

    op.drop_index("ix_change_sets_project_id", table_name="change_sets")
    op.drop_table("change_sets")

    op.drop_index(
        "ix_component_relationships_target_component_id", table_name="component_relationships"
    )
    op.drop_index(
        "ix_component_relationships_source_component_id", table_name="component_relationships"
    )
    op.drop_index("ix_component_relationships_project_id", table_name="component_relationships")
    op.drop_table("component_relationships")

    op.drop_index("ix_components_project_id", table_name="components")
    op.drop_table("components")

    op.drop_table("projects")

    bind = op.get_bind()
    experiment_outcome_enum.drop(bind, checkfirst=True)
