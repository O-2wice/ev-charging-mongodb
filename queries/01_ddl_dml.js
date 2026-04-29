use("ev_charging_nosql");

// Q1 creates a compound index for status-and-date session monitoring queries.
print("\nQ1 DDL - create index on charging_sessions status + start");
printjson(
  db.charging_sessions.createIndex(
    { session_status: 1, session_start: 1 },
    { name: "idx_cs_status_start" }
  )
);

// Q2 creates a compound index for reading one session's meter timeline in order.
print("\nQ2 DDL - create index on meter_readings session + reading time");
printjson(
  db.meter_readings.createIndex(
    { session_id: 1, reading_time: 1 },
    { name: "idx_mr_session_time" }
  )
);

// Q3 finds one real active session first, then updates only that document.
print("\nQ3 DML - set one STARTED session to FAILED");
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

// Q4 demonstrates a conditional bulk update over all failed sessions awaiting payment.
print("\nQ4 DML - bulk update FAILED sessions to WAIVED");
printjson(
  db.charging_sessions.updateMany(
    { session_status: "FAILED", payment_status: "PENDING" },
    { $set: { payment_status: "WAIVED" } }
  )
);

// The insert/delete pair proves reversible DML without leaving test data behind.
print("\nQ4 DML evidence - insert and remove one maintenance ticket");
const ins = db.maintenance_tickets.insertOne({
  ticket_id: 9999991,
  station_id: 1,
  connector_id: 1,
  issue_type: "TEST_INSERT",
  issue_status: "OPEN",
  created_at: new Date(),
});
printjson(ins);
printjson(db.maintenance_tickets.deleteOne({ _id: ins.insertedId }));
