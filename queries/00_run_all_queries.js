use("ev_charging_nosql");

// Execute the query scripts in the same order used in the documentation.
print("\n=== RUNNING 01_ddl_dml.js ===");
load("queries/01_ddl_dml.js");

print("\n=== RUNNING 02_simple_queries.js ===");
load("queries/02_simple_queries.js");

print("\n=== RUNNING 03_complex_queries.js ===");
load("queries/03_complex_queries.js");
