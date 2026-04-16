# DCIMS — Data Center Infrastructure Management System

> Oracle SQL + Supabase Realtime + Ethereum Smart Contracts + IPFS + React/Tailwind

---

## Prerequisites

| Tool | Version | Purpose |
|---|---|---|
| Node.js | 20+ | Server + client runtime |
| Oracle Database | 21c XE | Primary structured DB |
| Docker Desktop | latest | Oracle + Hardhat containers |
| MetaMask | latest | Wallet for on-chain SLA ops |
| Supabase account | — | Realtime DB + Auth |
| Pinata account | — | IPFS config snapshot storage |

---

## Quick Start

### 1. Clone & Environment Setup

```bash
cd C:\Users\ShresthaChandra\.gemini\antigravity\scratch\dcims

# Copy environment template
cp .env.example .env
# Fill in ORACLE_*, SUPABASE_*, PINATA_JWT, ADMIN_PRIVATE_KEY
```

### 2. Start Oracle + Hardhat via Docker

```bash
# First-time pull (Oracle image requires free OCI registry login):
# docker login container-registry.oracle.com

docker compose up -d oracle-xe hardhat-node

# Wait for Oracle to be healthy (~2 minutes first run)
docker compose logs -f oracle-xe
```

### 3. Run Oracle SQL Setup (in order)

Connect to Oracle using SQL Developer, SQL*Plus, or the Oracle container:

```bash
# Via Docker exec SQL*Plus:
docker exec -it dcims-oracle sqlplus DCIMS/DCIMSPassword123@XEPDB1

# Or connect with SQL Developer:
# Host: localhost, Port: 1521, Service: XEPDB1
# User: sys as SYSDBA (to create DCIMS schema)
```

Run scripts in order:
```sql
@oracle/01_sequences.sql
@oracle/02_tables.sql
@oracle/03_triggers.sql
@oracle/04_packages.sql
@oracle/05_views.sql
@oracle/06_seed.sql
```

### 4. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com)
2. Copy your **Project URL** and **Anon Key** to `.env`
3. In the Supabase Dashboard → SQL Editor, run each migration in order:
   - `supabase/migrations/001_profiles.sql`
   - `supabase/migrations/002_capacity_metrics.sql`
   - `supabase/migrations/003_alerts.sql`
   - `supabase/migrations/004_node_status_live.sql`
   - `supabase/migrations/005_rls_policies.sql`
4. Go to **Database → Replication** and enable Realtime for:
   - `capacity_metrics`, `alerts`, `node_status_live`
5. Go to **Authentication → Users** and create your first admin user
6. In the SQL Editor, set their role:
   ```sql
   UPDATE public.profiles SET role = 'ADMIN' WHERE id = 'your-user-uuid';
   ```

### 5. Deploy Smart Contract

```bash
cd blockchain
npm install

# Start Hardhat node (if not using Docker)
npx hardhat node

# In another terminal, deploy:
npm run deploy:local

# Copy CONTRACT_ADDRESS from output to .env
```

### 6. Start the Express API

```bash
cd server
npm install
npm run dev
# Server starts on http://localhost:4000
```

### 7. Start the React Frontend

```bash
cd client
npm run dev
# App opens at http://localhost:5173
```

---

## Project Structure

```
dcims/
├── oracle/              # SQL scripts (run in order)
│   ├── 01_sequences.sql
│   ├── 02_tables.sql
│   ├── 03_triggers.sql
│   ├── 04_packages.sql
│   ├── 05_views.sql
│   └── 06_seed.sql
├── supabase/
│   └── migrations/      # Run in Supabase SQL Editor
├── blockchain/          # Hardhat + Solidity
│   ├── contracts/DCIMSContract.sol
│   ├── scripts/deploy.js
│   └── test/
├── server/              # Express API
│   └── src/
│       ├── routes/      # nodes, racks, incidents, slas, configs, reports, audit
│       ├── db/          # oraclePool.js, supabaseAdmin.js
│       ├── middleware/  # auth.js (JWT), rbac.js (roles)
│       └── services/    # contractService.js, ipfsService.js
├── client/              # React 18 + Vite + Tailwind v3
│   └── src/
│       ├── components/  # Layout, Nodes, Alerts, Charts, SLAs, Incidents
│       ├── pages/       # Dashboard, Nodes, NodeDetail, Incidents, SLAs, Configs, Reports, Audit
│       ├── hooks/       # useSupabaseRealtime, useOracleQuery, useMetaMask
│       ├── store/       # Zustand: auth, node, alert, incident
│       ├── lib/         # supabaseClient, oracleApi, ethersContract, pinataClient
│       └── utils/       # crypto.js (AES-256-GCM), format.js
├── docker-compose.yml
└── .env.example
```

---

## User Roles

| Role | Login | Can Do |
|---|---|---|
| ADMIN | admin@dcims.io | Full access: nodes, SLAs, users, reports, blockchain |
| ENGINEER | engineer@dcims.io | Nodes, incidents, config snapshots |
| AUDITOR | auditor@dcims.io | Read-only: all data, audit log |

Seed passwords are set when you create Supabase Auth users. Default seed emails match the Oracle seed data.

---

## Acceptance Criteria Checklist

| AC | Description | Test Method |
|---|---|---|
| AC-01 | Supabase Auth login | Login with seed user → Oracle USERS row verified |
| AC-02 | Node registration | POST /api/nodes → Oracle NODES + Supabase node_status_live |
| AC-03 | Realtime metrics | capacity_metrics INSERT → NodeCard sparkline updates < 2s |
| AC-04 | Threshold alert | CPU > 85% → Supabase alerts row → dashboard toast |
| AC-05 | SLA on-chain | registerSLA tx on Hardhat → Oracle contract_tx_hash |
| AC-06 | Breach on-chain | recordBreach tx → Oracle SLA_BREACHES with block number |
| AC-07 | IPFS snapshot | Upload → CID → Oracle CONFIG_SNAPSHOTS → decrypt matches |
| AC-08 | Tamper detection | Modified blob → AES-GCM auth tag fail → clear error |
| AC-09 | Incident audit | Status change → INCIDENT_LOG + AUDIT_TRAIL rows |
| AC-10 | Reports | PKG_REPORTS.capacity_report returns verified avg values |
| AC-11 | RBAC | AUDITOR JWT → POST /api/nodes → 403 |
| AC-12 | Audit trail | Every DML on NODES/SLAS/INCIDENTS/USERS → AUDIT_TRAIL row |

---

## Smart Contract

**`DCIMSContract.sol`** — Solidity 0.8.24

| Function | Gas Est. | Description |
|---|---|---|
| `registerSLA()` | ~65,000 | Register SLA commitment on-chain |
| `recordBreach()` | ~45,000 | Record breach with immutable timestamp |
| `terminateSLA()` | ~30,000 | Mark SLA as terminated |
| `getSLABreachCount()` | view | Read breach count |

Test: `cd blockchain && npx hardhat test`

---

## API Reference

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | /api/nodes | ENGINEER+ | List nodes |
| POST | /api/nodes | ADMIN | Register node |
| PATCH | /api/nodes/:id/status | ADMIN | Update status |
| GET | /api/incidents | ENGINEER+ | Open incidents |
| POST | /api/incidents | ENGINEER+ | Raise incident |
| PATCH | /api/incidents/:id | ENGINEER+ | Update status |
| GET | /api/slas | ADMIN | SLA list |
| POST | /api/slas | ADMIN | Create SLA + on-chain |
| POST | /api/slas/:id/breach | ADMIN | Record breach |
| POST | /api/configs/upload | ENGINEER+ | Upload encrypted config |
| GET | /api/reports/capacity | ADMIN | Capacity report |
| GET | /api/audit-log | AUDITOR+ | Audit trail |

---

## 🔐 Security Notes

- `ADMIN_PRIVATE_KEY` must be a **test wallet only**. Never use a mainnet wallet.
- Config encryption keys are derived from MetaMask signatures and **never stored** anywhere.
- AES-GCM auth tag guarantees tamper detection — a modified IPFS blob will always fail to decrypt.
- Oracle RLS policies restrict all Supabase table access by role.
- All API routes require valid Supabase JWT.
