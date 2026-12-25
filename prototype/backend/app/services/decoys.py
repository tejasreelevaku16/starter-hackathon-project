"""Deception resource registry service backed by SQLite."""

from datetime import datetime, timezone
from typing import Any

from app.database import get_connection

CATEGORY_BY_TYPE = {
    "decoy_credential": "Decoy API Keys",
    "decoy_db_credential": "Fake Database Credentials",
    "canary_file": "Canary Files",
    "decoy_admin": "Fake Admin Interfaces",
    "decoy_endpoint": "Decoy Internal APIs",
    "decoy_config": "Synthetic Config Files",
}

CREDENTIAL_RESOURCE_TYPES = {"decoy_credential", "decoy_db_credential"}


class DuplicateDecoyResource(ValueError):
    """Raised when registering a decoy ID that already exists."""


def _hydrate_decoy_row(connection: Any, row: Any) -> dict[str, Any]:
    data = dict(row)
    data["active"] = bool(data["active"])
    data["status"] = "active" if data["active"] else "inactive"
    stats = connection.execute(
        """
        SELECT COUNT(*) AS trigger_count, MAX(id) AS last_event_id
        FROM security_events
        WHERE resource_id = ? OR credential_id = ?
        """,
        (data["id"], data["id"]),
    ).fetchone()
    data["trigger_count"] = stats["trigger_count"] if stats else 0
    data["last_event_id"] = stats["last_event_id"] if stats else None
    bindings = connection.execute(
        """
        SELECT credential_id
        FROM decoy_resource_bindings
        WHERE resource_id = ?
        ORDER BY credential_id
        """,
        (data["id"],),
    ).fetchall()
    data["bound_credential_ids"] = [b["credential_id"] for b in bindings]
    return data


def list_decoys(
    resource_type: str | None = None,
    category: str | None = None,
    active: bool | None = None,
) -> list[dict[str, Any]]:
    """List registered synthetic decoy resources with optional parameterized filters."""
    clauses: list[str] = []
    params: list[Any] = []
    if resource_type is not None:
        clauses.append("resource_type = ?")
        params.append(resource_type)
    if category is not None:
        clauses.append("LOWER(category) = LOWER(?)")
        params.append(category)
    if active is not None:
        clauses.append("active = ?")
        params.append(1 if active else 0)
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as connection:
        rows = connection.execute(
            f"""
            SELECT id, name, resource_type, category, description,
                   location, classification, active, planted_at
            FROM deception_resources
            {where_sql}
            ORDER BY id
            """,
            params,
        ).fetchall()
        return [_hydrate_decoy_row(connection, row) for row in rows]


def list_decoy_categories() -> list[dict[str, Any]]:
    """Return total, active, and inactive counts grouped by deception category."""
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                category,
                COUNT(*) AS total_count,
                SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END) AS active_count,
                SUM(CASE WHEN active = 0 THEN 1 ELSE 0 END) AS inactive_count
            FROM deception_resources
            GROUP BY category
            ORDER BY category ASC
            """
        ).fetchall()
        return [
            {
                "category": row["category"],
                "total_count": row["total_count"],
                "active_count": row["active_count"] or 0,
                "inactive_count": row["inactive_count"] or 0,
            }
            for row in rows
        ]


def get_decoy(decoy_id: str) -> dict[str, Any] | None:
    """Retrieve one registered synthetic decoy resource by ID."""
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT id, name, resource_type, category, description,
                   location, classification, active, planted_at
            FROM deception_resources
            WHERE id = ?
            """,
            (decoy_id,),
        ).fetchone()
        if row is None:
            return None
        return _hydrate_decoy_row(connection, row)


def register_decoy(decoy_input: dict[str, Any]) -> dict[str, Any]:
    """Register a new synthetic decoy resource and sync decoy_credentials when needed."""
    decoy_id = decoy_input["id"]
    resource_type = decoy_input["resource_type"]
    category = decoy_input.get("category") or CATEGORY_BY_TYPE.get(
        resource_type, "Synthetic Decoy"
    )
    active_int = 1 if decoy_input.get("active", True) else 0
    planted_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")

    with get_connection() as connection:
        existing = connection.execute(
            "SELECT 1 FROM deception_resources WHERE id = ?",
            (decoy_id,),
        ).fetchone()
        if existing is not None:
            raise DuplicateDecoyResource(
                f"Decoy resource '{decoy_id}' is already registered."
            )

        connection.execute(
            """
            INSERT INTO deception_resources (
                id, name, resource_type, category, description,
                location, classification, active, planted_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'synthetic', ?, ?)
            """,
            (
                decoy_id,
                decoy_input["name"],
                resource_type,
                category,
                decoy_input["description"],
                decoy_input["location"],
                active_int,
                planted_at,
            ),
        )

        if resource_type in CREDENTIAL_RESOURCE_TYPES:
            legacy_type = (
                "db_credential"
                if resource_type == "decoy_db_credential"
                else "api_credential"
            )
            connection.execute(
                """
                INSERT OR IGNORE INTO decoy_credentials (
                    id, name, resource_type, description, active, planted_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    decoy_id,
                    decoy_input["name"],
                    legacy_type,
                    decoy_input["description"],
                    active_int,
                    planted_at,
                ),
            )

        row = connection.execute(
            """
            SELECT id, name, resource_type, category, description,
                   location, classification, active, planted_at
            FROM deception_resources
            WHERE id = ?
            """,
            (decoy_id,),
        ).fetchone()
        return _hydrate_decoy_row(connection, row)


def update_decoy_status(decoy_id: str, active: bool) -> dict[str, Any] | None:
    """Activate or deactivate a synthetic decoy resource across tables."""
    active_int = 1 if active else 0
    with get_connection() as connection:
        existing = connection.execute(
            "SELECT id FROM deception_resources WHERE id = ?",
            (decoy_id,),
        ).fetchone()
        if existing is None:
            return None

        connection.execute(
            "UPDATE deception_resources SET active = ? WHERE id = ?",
            (active_int, decoy_id),
        )
        connection.execute(
            "UPDATE decoy_credentials SET active = ? WHERE id = ?",
            (active_int, decoy_id),
        )

        row = connection.execute(
            """
            SELECT id, name, resource_type, category, description,
                   location, classification, active, planted_at
            FROM deception_resources
            WHERE id = ?
            """,
            (decoy_id,),
        ).fetchone()
        return _hydrate_decoy_row(connection, row)
