use("ev_charging_nosql");

// Q7 filters completed sessions, derives a year-month key, then totals energy by month.
print("\nQ7 Complex aggregation - monthly energy totals (3+ stages)");
printjson(
  db.charging_sessions.aggregate([
    // Keep only sessions that produced successful charging energy.
    { $match: { session_status: "COMPLETED" } },
    {
      // Convert exported ISO date text to a MongoDB date and format it as YYYY-MM.
      $addFields: {
        session_month: {
          $dateToString: {
            format: "%Y-%m",
            date: { $toDate: "$session_start" }
          }
        }
      }
    },
    {
      // Sum energy and count sessions for each calendar month.
      $group: {
        _id: "$session_month",
        total_kwh: { $sum: "$energy_kwh" },
        sessions: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]).toArray()
);

// Q8 ranks high-use connectors by completed-session count and revenue.
print("\nQ8 Complex aggregation - most-used connector ranking (3+ stages)");
printjson(
  db.charging_sessions.aggregate([
    // Restrict the analysis to completed sessions.
    { $match: { session_status: "COMPLETED" } },
    {
      // Aggregate usage and revenue by connector.
      $group: {
        _id: "$connector_id",
        completed_sessions: { $sum: 1 },
        total_revenue: { $sum: "$total_cost" },
      },
    },
    // Keep connectors with enough sessions to be operationally meaningful.
    { $match: { completed_sessions: { $gte: 25 } } },
    { $sort: { completed_sessions: -1 } },
    { $limit: 15 },
  ]).toArray()
);

// Q9 uses $lookup to enrich unpaid sessions with customer names.
print("\nQ9 Complex aggregation with $lookup - unpaid session details");
printjson(
  db.charging_sessions.aggregate([
    // Start from completed sessions that still have pending payment.
    { $match: { session_status: "COMPLETED", payment_status: "PENDING" } },
    {
      // Join customer details by customer_id.
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "customer_id",
        as: "customer",
      },
    },
    // Flatten the one-customer array created by $lookup.
    { $unwind: "$customer" },
    {
      // Return only the payment review fields needed for the result.
      $project: {
        _id: 0,
        session_id: 1,
        customer_id: 1,
        customer_name: { $concat: ["$customer.first_name", " ", "$customer.last_name"] },
        total_cost: 1,
      },
    },
    { $sort: { total_cost: -1 } },
    { $limit: 20 },
  ]).toArray()
);

// Q10 summarizes average completed-session energy and cost per tariff.
print("\nQ10 Analytical query - average completed-session metrics by tariff");
printjson(
  db.charging_sessions.aggregate([
    // Only completed sessions have final energy and cost values.
    { $match: { session_status: "COMPLETED" } },
    {
      // Compute tariff-level averages and session counts.
      $group: {
        _id: "$tariff_id",
        avg_energy_kwh: { $avg: "$energy_kwh" },
        avg_total_cost: { $avg: "$total_cost" },
        sessions: { $sum: 1 },
      },
    },
    {
      // Attach the human-readable tariff name.
      $lookup: {
        from: "tariffs",
        localField: "_id",
        foreignField: "tariff_id",
        as: "tariff",
      },
    },
    // Preserve grouped rows even if a tariff reference is missing.
    { $unwind: { path: "$tariff", preserveNullAndEmptyArrays: true } },
    {
      // Format the output for reporting.
      $project: {
        _id: 0,
        tariff_id: "$_id",
        tariff_name: { $ifNull: ["$tariff.tariff_name", "UNKNOWN"] },
        avg_energy_kwh: { $round: ["$avg_energy_kwh", 2] },
        avg_total_cost: { $round: ["$avg_total_cost", 2] },
        sessions: 1,
      },
    },
    { $sort: { tariff_id: 1 } },
  ]).toArray()
);
