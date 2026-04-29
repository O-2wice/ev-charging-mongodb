/**
 * 01_ddl_dml.js — DDL and DML Operations (Q1–Q4)
 *
 * Q1 (DDL): Compound index on charging_sessions(session_status, session_start).
 * Q2 (DDL): Compound index on meter_readings(session_id, reading_time).
 * Q3 (DML): Targeted single-document status update.
 * Q4 (DML): Conditional bulk update plus reversible insert/delete pair.
 *
 * Run individually:
 *   mongosh mongodb://localhost:27017 queries/01_ddl_dml.js
 *
 * Database: ev_charging_nosql
 */

use("ev_charging_nosql");

// ---------------------------------------------------------------------------
// Q1 — DDL: Session-status compound index
// ---------------------------------------------------------------------------
// Session status is placed first because it is the equality predicate in most
// operational queries.  Session start is the secondary key for range filtering
// and sorting within a chosen status group.  The named index makes it easy to
// identify and drop this specific index if the schema evolves.

print("\nQ1 DDL - create compound index on charging_sessions (status, start)");
printjson(
  db.charging_sessions.createIndex(
    { session_status: 1, session_start: 1 },
    { name: "idx_cs_status_start" }
  )
);

// ---------------------------------------------------------------------------
// Q2 — DDL: Meter-reading timeline index
// ---------------------------------------------------------------------------
// Meter readings are only meaningful relative to their parent session and in
// chronological order.  This index supports the common diagnostic pattern of
// retrieving all readings for one session sorted by recording time.

print("\nQ2 DDL - create compound index on meter_readings (session_id, reading_time)");
printjson(
  db.meter_readings.createIndex(
    { session_id: 1, reading_time: 1 },
    { name: "idx_mr_session_time" }
  )
);

// ---------------------------------------------------------------------------
// Q3 — DML: Targeted single-session status update
// ---------------------------------------------------------------------------
// findOne retrieves the _id of one real active session, so the subsequent
// updateOne targets exactly that document.  Updating by _id prevents
// accidental multi-document writes and makes the change auditable.

print("\nQ3 DML - update one STARTED session to FAILED / WAIVED");
const q3Target = db.charging_sessions.findOne(
  { session_status: "STARTED" },
  { _id: 1, session_id: 1, session_start: 1 }
);
printjson(
  db.charging_sessions.updateOne(
    { _id: q3Target._id },
    { $set: { session_status: "FAILED", payment_status: "WAIVED" } }
  )
);

// ---------------------------------------------------------------------------
// Q4 — DML: Conditional bulk update + reversible insert/delete
// ---------------------------------------------------------------------------
// updateMany applies a status-based waiver to every failed session that still
// has a PENDING payment.  The subsequent insertOne / deleteOne pair
// demonstrates reversible DML on the maintenance_tickets collection without
// leaving test data in the final dataset.

print("\nQ4 DML - bulk update: FAILED + PENDING sessions → WAIVED");
printjson(
  db.charging_sessions.updateMany(
    { session_status: "FAILED", payment_status: "PENDING" },
    { $set: { payment_status: "WAIVED" } }
  )
);

print("\nQ4 DML evidence - insert one test maintenance ticket then delete it");
const ins = db.maintenance_tickets.insertOne({
  ticket_id:    9999991,
  station_id:   1,
  connector_id: 1,
  issue_type:   "TEST_INSERT",
  issue_status: "OPEN",
  created_at:   new Date(),
});
printjson(ins);
// Delete the inserted document immediately using its auto-generated _id so
// no artificial test record remains after this script completes.
printjson(db.maintenance_tickets.deleteOne({ _id: ins.insertedId }));
