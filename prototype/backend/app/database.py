"""SQLite connection management and idempotent schema initialization."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Generator

from app.config import settings


def get_database_path() -> Path:
    """Return the configured SQLite file path."""
    return settings.database_path


@contextmanager
def get_connection() -> Generator[sqlite3.Connection, None, None]:
    """Open one SQLite connection and commit or roll back its transaction."""
    database_path = get_database_path()
    database_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path, timeout=5)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database() -> None:
    """Create the local schema and seed clearly synthetic decoy resources."""
    with get_connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS decoy_credentials (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                description TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                planted_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS security_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                resource_id TEXT NOT NULL,
                credential_id TEXT REFERENCES decoy_credentials(id),
                journey_id TEXT,
                actor_label TEXT,
                occurred_at TEXT NOT NULL,
                severity TEXT NOT NULL,
                confidence REAL NOT NULL,
                detection_reason TEXT,
                previous_hash TEXT,
                integrity_hash TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS incidents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id INTEGER NOT NULL UNIQUE REFERENCES security_events(id),
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                severity TEXT NOT NULL,
                confidence REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TEXT NOT NULL
            );

            CREATE TRIGGER IF NOT EXISTS prevent_security_event_update
            BEFORE UPDATE ON security_events
            BEGIN
                SELECT RAISE(ABORT, 'security events are append-only');
            END;

            CREATE TRIGGER IF NOT EXISTS prevent_security_event_delete
            BEFORE DELETE ON security_events
            BEGIN
                SELECT RAISE(ABORT, 'security events are append-only');
            END;

            CREATE TABLE IF NOT EXISTS company_resources (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                description TEXT NOT NULL,
                department TEXT NOT NULL,
                location TEXT NOT NULL,
                classification TEXT NOT NULL DEFAULT 'synthetic',
                active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS deception_resources (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                location TEXT NOT NULL,
                classification TEXT NOT NULL DEFAULT 'synthetic',
                active INTEGER NOT NULL DEFAULT 1,
                planted_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS decoy_resource_bindings (
                resource_id TEXT NOT NULL REFERENCES deception_resources(id),
                credential_id TEXT NOT NULL REFERENCES decoy_credentials(id),
                binding_type TEXT NOT NULL,
                description TEXT NOT NULL,
                PRIMARY KEY (resource_id, credential_id)
            );

            CREATE TABLE IF NOT EXISTS incident_notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                incident_id INTEGER NOT NULL REFERENCES incidents(id),
                author TEXT NOT NULL,
                note TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS containment_actions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                incident_id INTEGER NOT NULL REFERENCES incidents(id),
                action_type TEXT NOT NULL,
                target_id TEXT,
                summary TEXT NOT NULL,
                simulated INTEGER NOT NULL DEFAULT 1,
                performed_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS event_journey_links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                journey_id TEXT NOT NULL,
                event_id INTEGER NOT NULL UNIQUE REFERENCES security_events(id),
                credential_id TEXT,
                association_type TEXT NOT NULL,
                association_source TEXT NOT NULL,
                reason TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS event_detections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id INTEGER NOT NULL UNIQUE REFERENCES security_events(id),
                rule_id TEXT NOT NULL,
                base_rule_id TEXT NOT NULL,
                repeated_activity INTEGER NOT NULL DEFAULT 0,
                repeat_dimension TEXT,
                repeat_count INTEGER NOT NULL DEFAULT 1,
                window_minutes INTEGER,
                severity TEXT NOT NULL,
                confidence REAL NOT NULL,
                reason TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_security_events_journey_id
                ON security_events(journey_id);
            CREATE INDEX IF NOT EXISTS idx_security_events_credential_id
                ON security_events(credential_id);
            CREATE INDEX IF NOT EXISTS idx_security_events_resource_id
                ON security_events(resource_id);
            CREATE INDEX IF NOT EXISTS idx_security_events_occurred_at
                ON security_events(occurred_at);
            CREATE INDEX IF NOT EXISTS idx_incidents_status
                ON incidents(status);
            CREATE INDEX IF NOT EXISTS idx_incidents_event_id
                ON incidents(event_id);
            CREATE INDEX IF NOT EXISTS idx_incident_notes_incident_id
                ON incident_notes(incident_id);
            CREATE INDEX IF NOT EXISTS idx_containment_actions_incident_id
                ON containment_actions(incident_id);
            CREATE INDEX IF NOT EXISTS idx_event_journey_links_journey_id
                ON event_journey_links(journey_id);
            CREATE INDEX IF NOT EXISTS idx_event_detections_rule_id
                ON event_detections(rule_id);
            CREATE INDEX IF NOT EXISTS idx_event_detections_base_rule_id
                ON event_detections(base_rule_id);
            """
        )
        connection.executemany(
            """
            INSERT OR IGNORE INTO decoy_credentials
                (id, name, resource_type, description, active, planted_at)
            VALUES (?, ?, ?, ?, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            """,
            [
                (
                    "decoy-api-credential-001",
                    "Finance integration API decoy",
                    "api_credential",
                    "Synthetic planted decoy identifier; contains no usable API secret.",
                ),
                (
                    "decoy-admin-credential-001",
                    "Admin portal credential decoy",
                    "admin_credential",
                    "Synthetic planted decoy identifier; contains no usable password.",
                ),
                (
                    "decoy-db-credential-001",
                    "Finance database credential decoy",
                    "db_credential",
                    "Synthetic planted database credential identifier; contains no real database password or host.",
                ),
            ],
        )
        connection.executemany(
            """
            INSERT OR IGNORE INTO company_resources
                (id, name, resource_type, description, department, location, classification, active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'synthetic', 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            """,
            [
                (
                    "RES-EMP-DIR-001",
                    "Employee Directory",
                    "directory",
                    "Synthetic Nexus Finance Technologies staff directory with fictional employee records.",
                    "Human Resources",
                    "https://synthetic-local/internal/employee-directory",
                ),
                (
                    "RES-FIN-DB-001",
                    "Finance Database",
                    "database",
                    "Fictional ledger and budget database representation for isolated demo tracking.",
                    "Finance",
                    "postgres://synthetic-demo@local-isolated:5432/nexus_finance_demo",
                ),
                (
                    "RES-EMP-PORTAL-001",
                    "Internal Employee Portal",
                    "web_portal",
                    "Simulated intranet portal for fictional employees of Nexus Finance Technologies.",
                    "IT",
                    "https://synthetic-local/portal",
                ),
                (
                    "RES-DEV-CFG-001",
                    "Developer Configuration Files",
                    "config_repository",
                    "Synthetic repository containing non-functional placeholder developer configuration files.",
                    "Engineering",
                    "/srv/synthetic-app/config/",
                ),
                (
                    "RES-ADMIN-DASH-001",
                    "Internal Admin Dashboard",
                    "admin_console",
                    "Simulated internal administration console; exposes no real controls or systems.",
                    "IT",
                    "https://synthetic-local/internal/admin",
                ),
                (
                    "RES-CUST-REC-001",
                    "Synthetic Customer Records",
                    "dataset",
                    "Fictional customer profile dataset created solely for isolated hackathon demonstration.",
                    "Finance",
                    "https://synthetic-local/internal/customers-demo",
                ),
                (
                    "RES-INT-API-001",
                    "Internal API Endpoints",
                    "api_service",
                    "Catalog of simulated internal microservice API endpoints for decoy monitoring.",
                    "Engineering",
                    "https://synthetic-local/synthetic-api/v1",
                ),
                (
                    "RES-IT-INV-001",
                    "IT Infrastructure Inventory",
                    "inventory",
                    "Synthetic asset list of fictional workstations, servers, and demo network zones.",
                    "Security",
                    "https://synthetic-local/internal/it-inventory",
                ),
            ],
        )
        connection.executemany(
            """
            INSERT OR IGNORE INTO deception_resources
                (id, name, resource_type, category, description, location, classification, active, planted_at)
            VALUES (?, ?, ?, ?, ?, ?, 'synthetic', 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            """,
            [
                (
                    "decoy-api-credential-001",
                    "Finance integration API decoy",
                    "decoy_credential",
                    "Decoy API Keys",
                    "Synthetic planted decoy identifier; contains no usable API secret.",
                    "Planted inside /srv/synthetic-app/config/dev-secrets.env.decoy",
                ),
                (
                    "decoy-admin-credential-001",
                    "Admin portal credential decoy",
                    "decoy_credential",
                    "Decoy API Keys",
                    "Synthetic planted decoy identifier; contains no usable password.",
                    "Planted inside /srv/synthetic-wiki/admin-handoff.md.decoy",
                ),
                (
                    "decoy-db-credential-001",
                    "Finance database credential decoy",
                    "decoy_db_credential",
                    "Fake Database Credentials",
                    "Synthetic database credential identifier; contains no usable password or real host.",
                    "postgres://decoy_ro@synthetic-db-trap:5432/demo_ledger",
                ),
                (
                    "canary-dev-config-001",
                    "Developer environment canary config",
                    "canary_file",
                    "Canary Files",
                    "Synthetic developer configuration canary file referencing decoy-api-credential-001.",
                    "/srv/synthetic-app/config/dev-secrets.env.decoy",
                ),
                (
                    "canary-finance-keys-001",
                    "Q4 finance keys canary document",
                    "canary_file",
                    "Canary Files",
                    "Fictional canary document containing no real secrets; monitors unexpected reads.",
                    "/srv/synthetic-docs/Q4-Partner-Keys-Decoy.txt",
                ),
                (
                    "decoy-admin-portal-001",
                    "Fake internal admin portal",
                    "decoy_admin",
                    "Fake Admin Interfaces",
                    "Static synthetic admin portal trap for detecting unauthorized navigation or probes.",
                    "https://synthetic-local/synthetic-admin/billing-console",
                ),
                (
                    "decoy-endpoint-billing-001",
                    "Decoy billing export API endpoint",
                    "decoy_endpoint",
                    "Decoy Internal APIs",
                    "Simulated internal billing export API endpoint logging decoy credential presentations.",
                    "POST /synthetic-api/v1/billing-export",
                ),
                (
                    "decoy-endpoint-users-001",
                    "Decoy internal users directory API",
                    "decoy_endpoint",
                    "Decoy Internal APIs",
                    "Simulated internal user directory REST endpoint for local deception telemetry.",
                    "GET /synthetic-api/v1/internal-users",
                ),
                (
                    "decoy-config-env-001",
                    "Synthetic developer .env decoy file",
                    "decoy_config",
                    "Synthetic Config Files",
                    "Synthetic non-executable developer configuration file referencing decoy-db-credential-001.",
                    "/srv/synthetic-repo/.env.demo.decoy",
                ),
            ],
        )
        connection.executemany(
            """
            INSERT OR IGNORE INTO decoy_resource_bindings
                (resource_id, credential_id, binding_type, description)
            VALUES (?, ?, ?, ?)
            """,
            [
                (
                    "canary-dev-config-001",
                    "decoy-api-credential-001",
                    "contains_decoy_identifier",
                    "Synthetic canary config references decoy-api-credential-001 placeholder identifier.",
                ),
                (
                    "decoy-config-env-001",
                    "decoy-db-credential-001",
                    "contains_decoy_identifier",
                    "Synthetic developer .env decoy references decoy-db-credential-001 placeholder identifier.",
                ),
            ],
        )
