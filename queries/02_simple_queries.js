/**
 * 02_simple_queries.js — Simple Aggregation Queries (Q5–Q6)
 *
 * Q5: Count charging sessions by status to show the operational distribution.
 * Q6: Rank the top 5 stations by connector count for infrastructure capacity analysis.
 *
 * Run individually:
 *   mongosh mongodb://localhost:27017 queries/02_simple_queries.js
 *
 * Database: ev_charging_nosql
 */

use("ev_charging_nosql");

// ---------------------------------------------------------------------------
// Q5 — Session status distribution
// ---------------------------------------------------------------------------
// $group accumulates a count for each distinct session_status value.
// $sort in descending order surfaces the most common status first, making
// COMPLETED (the dominant category) appear at the top of the result.

print("\nQ5 Simple aggregation - count charging sessions by status (descending)");
printjson(
  db.charging_sessions.aggregate([
    { $group: { _id: "$session_status", cnt: { $sum: 1 } } },
    { $sort: { cnt: -1 } },
  ]).toArray()
);

// ---------------------------------------------------------------------------
// Q6 — Top 5 stations by connector count
// ---------------------------------------------------------------------------
// $group counts connector documents for each station_id.
// The secondary sort key (_id: 1) breaks ties deterministically.
// $limit returns only the five highest-capacity stations.

print("\nQ6 Simple aggregation - top 5 stations ranked by connector count");
printjson(
  db.connectors.aggregate([
    { $group: { _id: "$station_id", connectors: { $sum: 1 } } },
    { $sort: { connectors: -1, _id: 1 } },
    { $limit: 5 },
  ]).toArray()
);
