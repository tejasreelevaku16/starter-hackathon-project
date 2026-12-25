
"""Synthetic company environment for the Trust Labyrinth demo."""

from typing import Any

from app.database import get_connection

COMPANY = {
    "name": "Nexus Finance Technologies",
    "environment": "isolated_demo",
    "notice": "All company data and identities are fictional.",
}

EMPLOYEES = [
    {
        "id": "EMP-001",
        "name": "Aarav Sharma",
        "department": "Engineering",
        "role": "Software Engineer",
    },
    {
        "id": "EMP-002",
        "name": "Mira Reddy",
        "department": "Finance",
        "role": "Finance Analyst",
    },
    {
        "id": "EMP-003",
        "name": "Dev Mehta",
        "department": "IT",
        "role": "System Administrator",
    },
    {
        "id": "EMP-004",
        "name": "Ananya Rao",
        "department": "Security",
        "role": "Security Analyst",
    },
]


def _resource_dict(row: Any) -> dict[str, Any]:
    data = dict(row)
    data["active"] = bool(data["active"])
    return data


def list_company_resources(
    resource_type: str | None = None,
    department: str | None = None,
    active: bool | None = None,
) -> list[dict[str, Any]]:
    """Return fictional company resources stored in SQLite with optional filters."""
    clauses: list[str] = []
    params: list[Any] = []
    if resource_type is not None:
        clauses.append("resource_type = ?")
        params.append(resource_type)
    if department is not None:
        clauses.append("LOWER(department) = LOWER(?)")
        params.append(department)
    if active is not None:
        clauses.append("active = ?")
        params.append(1 if active else 0)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as connection:
        rows = connection.execute(
            f"""
            SELECT id, name, resource_type, description, department,
                   location, classification, active, created_at
            FROM company_resources
            {where_sql}
            ORDER BY id
            """,
            params,
        ).fetchall()
        return [_resource_dict(row) for row in rows]


def get_company_resource(resource_id: str) -> dict[str, Any] | None:
    """Retrieve one fictional company resource by its unique ID."""
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT id, name, resource_type, description, department,
                   location, classification, active, created_at
            FROM company_resources
            WHERE id = ?
            """,
            (resource_id,),
        ).fetchone()
        return _resource_dict(row) if row else None


def get_company_environment() -> dict[str, Any]:
    resources = list_company_resources()
    return {
        "company": COMPANY,
        "employees": EMPLOYEES,
        "employee_count": len(EMPLOYEES),
        "resources": resources,
        "resource_count": len(resources),
    }
