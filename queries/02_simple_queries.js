use("ev_charging_nosql");

// Q5 groups sessions by status to show the operational distribution.
print("\nQ5 Simple query - count sessions by status");
printjson(
  db.charging_sessions.aggregate([
    { $group: { _id: "$session_status", cnt: { $sum: 1 } } },
    { $sort: { cnt: -1 } },
  ]).toArray()
);

// Q6 counts connectors per station and returns the five largest stations.
print("\nQ6 Simple query - top 5 stations by connector count");
printjson(
  db.connectors.aggregate([
    { $group: { _id: "$station_id", connectors: { $sum: 1 } } },
    { $sort: { connectors: -1, _id: 1 } },
    { $limit: 5 },
  ]).toArray()
);
