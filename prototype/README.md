# Trust Labyrinth — Prototype Setup Guide

**Trust Labyrinth** is a local-only, synthetic cybersecurity deception platform for credential-trap detection, credential journey reconstruction, and tamper-evident incident investigation.

> **Safety Notice:** All company records, identities, decoy credentials, canary files, endpoints, and incidents in this prototype are **100% synthetic and fictional**. No real credentials, API keys, passwords, or external targets are used, and no AI/ML/LLM components are involved — all detections are deterministic and rule-based.

---

## Architecture

```text
[ React + Vite Frontend (localhost:5173) ]
                  │  JSON REST API
                  ▼
[ FastAPI Backend (localhost:8000) ]
  ├── Environment & Resources (/api/environment, /api/resources)
  ├── Deception Registry      (/api/decoys, /api/credentials)
  ├── Event Collector         (/api/events)
  ├── Rule-Based Detection    (app/detection/__init__.py)
  ├── Journey Reconstruction  (/api/journeys, /api/credential-journeys)
  ├── Incident Management     (/api/incidents, notes, simulated containment, export)
  ├── Evidence Integrity      (/api/evidence, SHA-256 hash chaining, manifests)
  └── Dashboard Summary       (/api/dashboard/stats)
                  │  Parameterized SQL + append-only triggers
                  ▼
[ SQLite Database (prototype/backend/trust_labyrinth.db) ]
```

---

## Prerequisites

| Tool | Version | Check with |
|------|---------|------------|
| Python | 3.10+ | `python3 --version` |
| Node.js | 18+ | `node -v` |
| Git | any | `git --version` |

---

## Backend Setup

### 1. Navigate to the backend directory

```bash
cd prototype/backend
```

### 2. Create and activate the virtual environment

If `.venv` does not already exist:

```bash
python3 -m venv .venv
```

Activate it:

- **Linux / macOS / WSL:**
  ```bash
  source .venv/bin/activate
  ```
- **Windows (PowerShell):**
  ```powershell
  .venv\Scripts\Activate.ps1
  ```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables (optional)

Copy `.env.example` to `.env` if you want to customize settings:

```bash
cp .env.example .env
```

Available variables:

| Variable | Default | Purpose |
|----------|---------|---------|
| `APP_ENV` | `development` | Local environment label |
| `DATABASE_PATH` | `./trust_labyrinth.db` | Local SQLite database file path |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |

### 5. Database initialization

The SQLite schema and synthetic demo seed data are initialized **automatically and idempotently** when the FastAPI app starts. Existing rows and tables are preserved.

To initialize manually without starting the server:

```bash
python -c "from app.database import initialize_database; initialize_database()"
```

### 6. Start the backend server

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Root status: `http://127.0.0.1:8000/`
- Health check: `http://127.0.0.1:8000/api/health`
- Interactive Swagger UI: **`http://127.0.0.1:8000/docs`**
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

---

## Running Tests

Tests run against isolated temporary SQLite databases and do **not** modify `trust_labyrinth.db`:

```bash
cd prototype/backend
.venv/bin/pytest -v
```

*(On an activated virtual environment, `pytest -v` also works.)*

---

## API Endpoints

### System & Dashboard
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/` | Service name, ready status, and local-demo safety notice |
| `GET` | `/api/health` | SQLite connectivity check |
| `GET` | `/api/dashboard/stats` | Live KPI counts and evidence-chain status for the dashboard |

### Synthetic Company Environment
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/environment` | Nexus Finance Technologies profile, 4 fictional employees, and synthetic resources |
| `GET` | `/api/resources` | List synthetic company resources (optional filters: `resource_type`, `department`, `active`) |
| `GET` | `/api/resources/{resource_id}` | Retrieve one synthetic company resource |

### Deception Resource Registry
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/credentials` | Legacy list of planted synthetic decoy credentials |
| `GET` | `/api/decoys` | List all registered decoys with trigger counts and bound credentials |
| `GET` | `/api/decoys/{decoy_id}` | Retrieve one registered decoy |
| `POST` | `/api/decoys` | Register a new synthetic decoy resource (rejects secret-like or unexpected fields) |
| `PATCH` | `/api/decoys/{decoy_id}/status` | Activate or deactivate a synthetic decoy (`{"active": true|false}`) |

### Security Events
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/events` | List events (filters: `event_type`, `resource_type`, `severity`, `journey_id`, `credential_id`, `limit`, `offset`) |
| `GET` | `/api/events/{event_id}` | Retrieve one security event |
| `POST` | `/api/events` | Record a synthetic security event (validates decoy exists & is active, rejects secret/extra fields, computes SHA-256 chain hash, runs rules, links journey) |

### Credential Journeys
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/journeys` | List reconstructed credential journeys with observed vs. inferred steps |
| `GET` | `/api/credential-journeys` | Frontend-compatible alias for `/api/journeys` |
| `GET` | `/api/journeys/{journey_id}` | Chronological journey reconstruction for a single journey ID |

### Incidents & Simulated Containment
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/incidents` | List incidents (filters: `status`, `severity`, `limit`, `offset`) |
| `GET` | `/api/incidents/{incident_id}` | Full incident detail including chronological timeline, notes, containment actions, and evidence verification |
| `PATCH` | `/api/incidents/{incident_id}` | Update incident status (`New`, `Under Investigation`, `Escalated`, `False Positive`, `Closed`) and/or add an analyst note |
| `POST` | `/api/incidents/{incident_id}/notes` | Append a persisted analyst note |
| `POST` | `/api/incidents/{incident_id}/containment` | Record a **simulated** demo-only containment action (never blocks real IPs or touches real credentials) |
| `GET` | `/api/incidents/{incident_id}/export` | Export incident bundle and evidence manifest as JSON |

### Evidence Integrity
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/evidence` | List all events with live hash-chain verification statuses |
| `GET` | `/api/evidence/manifest` | Export SHA-256 evidence manifest (optional `?incident_id=<id>`) |
| `GET` | `/api/evidence/verify/{event_id}` | Verify hash-chain integrity from genesis through `event_id` |
| `GET` | `/api/evidence/{evidence_id}/verify` | Backward-compatible hash-chain verification endpoint |
| `GET` | `/api/evidence/{event_id}` | Retrieve event evidence record with live verification and limitation notice |

> **Integrity Limitation Notice:** SHA-256 hash chaining supports tamper-evident integrity checking of stored database rows, but it is **not** a complete legal chain-of-custody system.

---

## Sample Demonstration Workflow

With the backend running on `http://127.0.0.1:8000`:

1. **Inspect the synthetic environment and decoys:**
   ```bash
   curl http://127.0.0.1:8000/api/environment
   curl http://127.0.0.1:8000/api/decoys
   ```
2. **Simulate reading a canary developer configuration file** (contains binding to `decoy-api-credential-001`):
   ```bash
   curl -X POST http://127.0.0.1:8000/api/events \
     -H "Content-Type: application/json" \
     -d '{
       "event_type": "canary_config_read",
       "resource_type": "canary_file",
       "resource_id": "canary-dev-config-001",
       "actor_label": "demo-session-01"
     }'
   ```
3. **Simulate presenting that decoy credential against a decoy internal endpoint:**
   ```bash
   curl -X POST http://127.0.0.1:8000/api/events \
     -H "Content-Type: application/json" \
     -d '{
       "event_type": "decoy_credential_used",
       "resource_type": "decoy_endpoint",
       "resource_id": "decoy-endpoint-billing-001",
       "credential_id": "decoy-api-credential-001",
       "actor_label": "demo-session-01"
     }'
   ```
4. **Inspect the reconstructed journey** (replace `<JOURNEY_ID>` with the value returned above):
   ```bash
   curl http://127.0.0.1:8000/api/journeys/<JOURNEY_ID>
   ```
5. **Inspect incidents and verify evidence integrity:**
   ```bash
   curl http://127.0.0.1:8000/api/incidents
   curl http://127.0.0.1:8000/api/evidence/manifest
   ```

---

## Frontend Setup (Optional)

```bash
cd prototype/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Set `VITE_API_BASE_URL` in `prototype/frontend/.env` if your backend runs on a different URL.

---

## Troubleshooting

- **`uvicorn: command not found`** → Ensure the virtual environment is activated (`source .venv/bin/activate`).
- **Port `8000` already in use** → Stop the running process or start with `--port 8001` and update `VITE_API_BASE_URL` accordingly.
- **CORS errors in the browser** → Verify `CORS_ORIGINS` in `prototype/backend/.env` includes the exact frontend origin (`http://localhost:5173`).
- **`422 Unprocessable Entity` on `POST /api/events`** → Confirm the target decoy exists in `GET /api/decoys`, is `active: true`, and your payload contains no unexpected or secret-like fields.
- **Append-only SQLite error (`security events are append-only`)** → This is intentional; `security_events` rows are protected by SQLite triggers against `UPDATE` and `DELETE`.
