# EV Charging Network — MongoDB NoSQL Extension

**Course:** Database + Models, Semester 2 — ELTE Faculty of Informatics  
**Student:** Robert Ouko Oyombe | KFI3YI  
**Date:** April 2026

---

## Overview

This repository contains the NoSQL extension of an EV Charging Network database assignment. Operational data from a nine-table Oracle relational schema is migrated to MongoDB and queried through ten MongoDB operations covering DDL index creation, DML document updates, and complex multi-stage aggregation pipelines.

The full project report — including rationale, migration process, query results with screenshots, Oracle vs MongoDB comparison, LLM usage disclosure, and code appendix — is in [`docs/EV_Charging_NoSQL_Project_Documentation.docx`](docs/EV_Charging_NoSQL_Project_Documentation.docx).

---

## Data Model

![EV Charging NoSQL Data Model](EV%20Charging%20NoSQL%20Data%20Model.png)

Nine Oracle entities are migrated as MongoDB collections into database `ev_charging_nosql`:

| Collection | Documents |
| --- | --- |
| `charging_sessions` | 100,000 |
| `meter_readings` | 110,000 |
| `customers` | 10,000 |
| `vehicles` | 12,000 |
| `maintenance_tickets` | 3,000 |
| `stations` | 120 |
| `connectors` | 360 |
| `tariffs` | 12 |
| `session_audit_log` | 2 |

---

## Repository Structure

```text
.
├── scripts/
│   ├── export_oracle_to_json.py   # Extract Oracle tables → NDJSON
│   └── import_to_mongo.py         # Bulk-load NDJSON → MongoDB collections
├── queries/
│   ├── 00_run_all_queries.js      # Entry point — loads Q1–Q10 in sequence
│   ├── 01_ddl_dml.js              # Q1–Q4: index creation + document updates
│   ├── 02_simple_queries.js       # Q5–Q6: status distribution, connector ranking
│   └── 03_complex_queries.js      # Q7–Q10: multi-stage aggregation pipelines
├── docs/
│   ├── EV_Charging_NoSQL_Project_Documentation.docx  # Submission document
│   ├── figures/                   # Query output evidence (PNG screenshots)
│   ├── final_documentation.md     # Markdown source of the report
│   └── llm_usage.md               # LLM usage disclosure
├── EV Charging NoSQL Data Model.png
└── Instructions.md                # Original assignment brief
```

---

## Prerequisites

- Python 3.9+
- `pip install oracledb pymongo`
- Oracle Database (source — credentials required)
- MongoDB Community Server running locally on port `27017`
- MongoDB Compass (recommended for query execution and evidence capture)

---

## Usage

### 1. Export from Oracle

```bash
python scripts/export_oracle_to_json.py
```

Credentials can be supplied via environment variables or entered interactively:

| Variable | Default | Description |
| --- | --- | --- |
| `ORACLE_USER` | prompted | Oracle username |
| `ORACLE_PASSWORD` | prompted | Oracle password |
| `ORACLE_HOST` | `localhost` | Oracle host |
| `ORACLE_PORT` | `2001` | Oracle port |
| `ORACLE_SERVICE` | `aramis` | Oracle service name |

Output: one NDJSON file per table written to `data/`, plus a row-count log at `output_logs/01_oracle_export_log.txt`.

### 2. Import to MongoDB

```bash
python scripts/import_to_mongo.py
```

| Variable | Default | Description |
| --- | --- | --- |
| `MONGO_URI` | `mongodb://localhost:27017` | MongoDB connection string |
| `MONGO_DB` | `ev_charging_nosql` | Target database name |

Output: nine collections loaded into MongoDB, counts logged to `output_logs/02_mongo_import_log.txt`.

### 3. Run queries

Open MongoDB Compass, connect to `mongodb://localhost:27017`, and select database `ev_charging_nosql`. Query scripts in `queries/` can be executed via the embedded mongosh shell or loaded with:

```javascript
load("queries/00_run_all_queries.js")
```

---

## Query Workload

| # | Type | Description |
| --- | --- | --- |
| Q1 | DDL | Compound index on `charging_sessions(session_status, session_start)` |
| Q2 | DDL | Compound index on `meter_readings(session_id, reading_time)` |
| Q3 | DML | Targeted single-document session-status update by `_id` |
| Q4 | DML | Bulk conditional update + reversible insert/delete |
| Q5 | Aggregation | Session status distribution |
| Q6 | Aggregation | Top stations by connector count |
| Q7 | Complex | Monthly energy totals for completed sessions (4-stage pipeline) |
| Q8 | Complex | Most-used connector ranking by session count and revenue (5-stage pipeline) |
| Q9 | Complex | Unpaid session details with `$lookup` customer enrichment (6-stage pipeline) |
| Q10 | Complex | Average session energy and cost grouped by tariff with `$lookup` |

---

## Related Repository

The relational source for this project — Oracle schema, PL/SQL objects, partitioning, execution-plan evidence, and full DDL — lives in a separate repository:

**[ev-charging-network-oracle-project](https://github.com/O-2wice/ev-charging-network-oracle-project)** — EV Charging Network Management System, Oracle Database implementation.

The two repositories are independent. This MongoDB repo references the Oracle schema entities by name but does not depend on or import from the Oracle repo directly.

---

## References

- Cattell, R. (2011). Scalable SQL and NoSQL data stores. *ACM SIGMOD Record*, 39(4), 12–27. <https://doi.org/10.1145/1978915.1978919>
- Gilbert, S., & Lynch, N. (2002). Brewer's conjecture and the feasibility of consistent, available, partition-tolerant web services. *ACM SIGACT News*, 33(2), 51–59.
- Brewer, E. A. (2012). CAP twelve years later. *Computer*, 45(2), 23–29.
- MongoDB Aggregation Pipeline: <https://www.mongodb.com/docs/manual/core/aggregation-pipeline/>
- Oracle Database Concepts 19c: <https://docs.oracle.com/en/database/oracle/oracle-database/19/cncpt.pdf>
