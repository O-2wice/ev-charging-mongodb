/**
 * 03_complex_queries.js — Complex Aggregation Pipelines (Q7–Q10)
 *
 * Q7:  Monthly completed-session energy totals (5-stage pipeline).
 * Q8:  Most-used connector ranking by session count and revenue (4-stage pipeline).
 * Q9:  Unpaid completed-session details enriched with customer names via $lookup.
 * Q10: Average energy and cost per tariff, enriched with tariff names via $lookup.
 *
 * Each query uses three or more aggregation stages, satisfying the assignment
 * requirement for complex MongoDB aggregation pipelines.
 *
 * Run individually:
 *   mongosh mongodb://localhost:27017 queries/03_complex_queries.js
 *
 * Database: ev_charging_nosql
 */

use("ev_charging_nosql");

// ---------------------------------------------------------------------------
// Q7 — Monthly completed-session energy totals  (complex, 5 stages)
// ---------------------------------------------------------------------------
// Pipeline stages:
//   1. $match   — keep only COMPLETED sessions (successful charges with energy data).
//   2. $addFields — convert the exported ISO date string to a BSON date and
//                   derive a YYYY-MM month key for grouping.
//   3. $group   — sum energy_kwh and count sessions per calendar month.
//   4. $sort    — order results chronologically by month key.
//
// $toDate is required because Oracle dates are serialised as ISO-8601 strings
// during export; MongoDB's date operators cannot act on plain strings directly.

print("\nQ7 Complex aggregation - monthly completed-session energy totals");
printjson(
  db.charging_sessions.aggregate([
    // Stage 1: restrict to sessions that produced successful charging energy.
    { $match: { session_status: "COMPLETED" } },
    {
      // Stage 2: convert the ISO date string and extract the YYYY-MM month key.
      $addFields: {
        session_month: {
          $dateToString: {
            format: "%Y-%m",
            date: { $toDate: "$session_start" },
          },
        },
      },
    },
    {
      // Stage 3: aggregate energy and session count per calendar month.
      $group: {
        _id:        "$session_month",
        total_kwh:  { $sum: "$energy_kwh" },
        sessions:   { $sum: 1 },
      },
    },
    // Stage 4: sort chronologically so the result reads as a time series.
    { $sort: { _id: 1 } },
  ]).toArray()
);

// ---------------------------------------------------------------------------
// Q8 — Most-used connector ranking  (complex, 4 stages)
// ---------------------------------------------------------------------------
// Pipeline stages:
//   1. $match   — completed sessions only (active/failed sessions have no
//                 confirmed revenue or delivered energy).
//   2. $group   — accumulate session count and total revenue per connector.
//   3. $match   — HAVING equivalent: keep connectors with ≥ 25 completed
//                 sessions so low-volume connectors do not distort the ranking.
//   4. $sort / $limit — return the 15 busiest connectors.

print("\nQ8 Complex aggregation - top 15 connectors by completed sessions and revenue");
printjson(
  db.charging_sessions.aggregate([
    // Stage 1: restrict analysis to sessions with confirmed outcomes.
    { $match: { session_status: "COMPLETED" } },
    {
      // Stage 2: compute usage count and total revenue per connector.
      $group: {
        _id:                "$connector_id",
        completed_sessions: { $sum: 1 },
        total_revenue:      { $sum: "$total_cost" },
      },
    },
    // Stage 3: HAVING clause — exclude connectors with fewer than 25 sessions
    // to focus the ranking on operationally significant connectors.
    { $match: { completed_sessions: { $gte: 25 } } },
    { $sort:  { completed_sessions: -1 } },
    { $limit: 15 },
  ]).toArray()
);

// ---------------------------------------------------------------------------
// Q9 — Unpaid completed-session details with customer lookup  (complex, 5 stages)
// ---------------------------------------------------------------------------
// Pipeline stages:
//   1. $match   — completed sessions with PENDING payment (revenue at risk).
//   2. $lookup  — join the customers collection on customer_id to retrieve
//                 account details without a separate query.
//   3. $unwind  — flatten the one-element customer array created by $lookup.
//   4. $project — select only the payment-review fields and concatenate
//                 first_name + last_name into a single readable name.
//   5. $sort / $limit — surface the 20 highest-value unpaid sessions.
//
// $lookup replaces a SQL JOIN: because MongoDB has no declarative foreign-key
// constraint, the join must be expressed explicitly in the pipeline.

print("\nQ9 Complex aggregation with $lookup - top 20 unpaid sessions with customer names");
printjson(
  db.charging_sessions.aggregate([
    // Stage 1: completed sessions that have not yet been settled or waived.
    { $match: { session_status: "COMPLETED", payment_status: "PENDING" } },
    {
      // Stage 2: left-join customers on the customer_id field.
      $lookup: {
        from:         "customers",
        localField:   "customer_id",
        foreignField: "customer_id",
        as:           "customer",
      },
    },
    // Stage 3: unwrap the single-element array produced by $lookup.
    { $unwind: "$customer" },
    {
      // Stage 4: project only the fields needed for a payment-review report.
      $project: {
        _id:           0,
        session_id:    1,
        customer_id:   1,
        customer_name: { $concat: ["$customer.first_name", " ", "$customer.last_name"] },
        total_cost:    1,
      },
    },
    // Stage 5: rank by outstanding amount so the highest-value cases appear first.
    { $sort:  { total_cost: -1 } },
    { $limit: 20 },
  ]).toArray()
);

// ---------------------------------------------------------------------------
// Q10 — Average completed-session metrics by tariff  (complex, 5 stages)
// ---------------------------------------------------------------------------
// Pipeline stages:
//   1. $match   — completed sessions only (failed/started sessions have no
//                 finalised cost or energy values).
//   2. $group   — compute per-tariff averages for energy and cost, plus count.
//   3. $lookup  — join the tariffs collection to retrieve human-readable names.
//   4. $unwind  — flatten the tariff array; preserveNullAndEmptyArrays keeps
//                 rows whose tariff document has been deleted from the source.
//   5. $project — round averages to two decimal places and substitute
//                 "UNKNOWN" for any missing tariff name.

print("\nQ10 Analytical aggregation - average energy and cost by tariff (with tariff names)");
printjson(
  db.charging_sessions.aggregate([
    // Stage 1: only completed sessions carry finalised energy and cost figures.
    { $match: { session_status: "COMPLETED" } },
    {
      // Stage 2: compute tariff-level averages and total session count.
      $group: {
        _id:             "$tariff_id",
        avg_energy_kwh:  { $avg: "$energy_kwh" },
        avg_total_cost:  { $avg: "$total_cost" },
        sessions:        { $sum: 1 },
      },
    },
    {
      // Stage 3: attach the human-readable tariff name from the tariffs collection.
      $lookup: {
        from:         "tariffs",
        localField:   "_id",
        foreignField: "tariff_id",
        as:           "tariff",
      },
    },
    // Stage 4: flatten the tariff array; preserve rows even if the tariff
    // document no longer exists in the tariffs collection.
    { $unwind: { path: "$tariff", preserveNullAndEmptyArrays: true } },
    {
      // Stage 5: format the output — round averages and label missing tariffs.
      $project: {
        _id:             0,
        tariff_id:       "$_id",
        tariff_name:     { $ifNull: ["$tariff.tariff_name", "UNKNOWN"] },
        avg_energy_kwh:  { $round: ["$avg_energy_kwh", 2] },
        avg_total_cost:  { $round: ["$avg_total_cost", 2] },
        sessions:        1,
      },
    },
    { $sort: { tariff_id: 1 } },
  ]).toArray()
);
