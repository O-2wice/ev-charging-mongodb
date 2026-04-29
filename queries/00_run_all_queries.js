/**
 * 00_run_all_queries.js — EV Charging Network NoSQL Workload Entry Point
 *
 * Runs the complete ten-query workload in the documented order by loading the
 * three query scripts sequentially.  Use this file as the single entry point
 * for a full workload execution.
 *
 * Usage (mongosh):
 *   mongosh mongodb://localhost:27017 queries/00_run_all_queries.js
 *
 * Alternatively, load this file from the embedded shell in MongoDB Compass
 * after connecting to mongodb://localhost:27017 and selecting the
 * ev_charging_nosql database.
 *
 * Script sequence:
 *   01_ddl_dml.js         Q1–Q4  (index creation and document updates)
 *   02_simple_queries.js  Q5–Q6  (status distribution and capacity ranking)
 *   03_complex_queries.js Q7–Q10 (multi-stage aggregation pipelines)
 *
 * Prerequisites:
 *   - MongoDB Community Server running on localhost:27017.
 *   - ev_charging_nosql database populated by scripts/import_to_mongo.py.
 */

use("ev_charging_nosql");

print("\n=== RUNNING 01_ddl_dml.js ===");
load("queries/01_ddl_dml.js");

print("\n=== RUNNING 02_simple_queries.js ===");
load("queries/02_simple_queries.js");

print("\n=== RUNNING 03_complex_queries.js ===");
load("queries/03_complex_queries.js");
