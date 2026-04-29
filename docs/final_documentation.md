# EV Charging Network — NoSQL Extension

**Student Name:** Robert Ouko Oyombe  
**Neptun Code:** KFI3YI  
**Date:** April 2026  
**Course:** Database + Models, Semester 2

---

## Introduction
The NoSQL extension of the EV Charging Network assignment migrates operational data from Oracle to MongoDB and evaluates ten NoSQL queries on the migrated collections. MongoDB was selected as the NoSQL target because the EV-charging domain contains master data, high-volume charging sessions, telemetry readings, pricing records, and maintenance events that can be studied effectively through document collections and aggregation pipelines.

The migration covers all nine entities from the Oracle implementation: `customers`, `vehicles`, `stations`, `connectors`, `tariffs`, `charging_sessions`, `meter_readings`, `maintenance_tickets`, and `session_audit_log`. Using the full scope preserves realistic analytical context and gives the Oracle-versus-MongoDB comparison more substance than a minimal two-table transfer.

The discussion follows the structure of the assignment: database choice, data import, query workload, DBMS comparison, references, and appendices. The comparison with Oracle is based on concrete implementation evidence from the earlier relational version rather than on a general SQL-versus-NoSQL description.

## 1. Choice of NoSQL Database and Technology Stack
### 1.1 Why MongoDB was selected
MongoDB was selected during the planning phase because the EV workload combines high-ingest session events with analytical aggregation over operational and telemetry data. In this context, aggregation pipelines provide a direct expression of grouped and transformed analytics (MongoDB Inc., n.d.-a), while the document model supports flexible operational record structures (MongoDB Inc., n.d.-b).

The selection is also consistent with published SQL/NoSQL trade-offs: NoSQL systems typically emphasize flexibility and scale-out analytics, while relational systems remain strong in strict normalization and built-in constraint enforcement (Cattell, 2011). Alternative NoSQL families such as column-family and specialized time-series engines were considered, but a document model was preferred because this workload combines operational reads, aggregation pipelines, and join-like enrichment in a single query layer.

### 1.2 Technologies used
Table 1 summarizes the technology stack used for the relational source, NoSQL target, migration pipeline, query execution, and evidence collection.

| Layer | Technology | Role |
| --- | --- | --- |
| Source DBMS | Oracle Database | Baseline relational system containing the original EV-charging schema and integrity rules |
| Target DBMS | MongoDB Community Server | Document-oriented NoSQL DBMS used to store and query the migrated EV records |
| GUI client | MongoDB Compass | Visual environment used to inspect collections, create indexes, update documents, run aggregation pipelines, and capture evidence |
| Compass query tools | Documents, Indexes, Aggregations, and embedded MongoDB shell | Interfaces used to execute filters, DDL-style index operations, DML updates, and analytical pipelines |
| Migration bridge | Python (`oracledb`, `pymongo`) | Controlled bridge for extracting Oracle rows and bulk-loading MongoDB collections |
| Interchange format | NDJSON | Streamable one-document-per-line format suitable for large MongoDB collection transfer |

## 2. Data Transfer: Oracle to MongoDB
### 2.1 Migration scope
All nine source entities were migrated to preserve complete analytical capability across customer, vehicle, station, connector, tariff, session, telemetry, maintenance, and audit data. In total, the migrated corpus contains approximately 235,494 documents, which preserves both operational and analytical context for the Oracle-versus-MongoDB comparison.

### 2.2 Export process
The Oracle export was carried out with the following command:
```powershell
python scripts/export_oracle_to_json.py
```

The export script connects to Oracle through `oracledb`, fetches each table in 5,000-row batches, converts values to JSON-safe representations, and writes NDJSON output files. Exported counts were:
- customers: 10,000
- vehicles: 12,000
- stations: 120
- connectors: 360
- tariffs: 12
- charging_sessions: 100,000
- meter_readings: 110,000
- maintenance_tickets: 3,000
- session_audit_log: 2

`meter_readings` exceeds `charging_sessions` because some sessions produce more than one telemetry row (approximately 1.1 readings per session in this dataset). `session_audit_log` remains small because it is event-driven and captures only selected trigger/procedure verification events in this phase.

NDJSON was preferred over a single large JSON array or CSV because each line corresponds to one MongoDB document. The format supports streaming export from Oracle, simpler batch import into MongoDB, and safer handling of large collections such as `charging_sessions` and `meter_readings`. The same files also remain compatible with MongoDB Compass because Compass accepts newline-delimited JSON when importing JSON files (MongoDB Inc., n.d.-c).

**Figure 1:** Oracle export row counts by table. Full output in `output_logs/01_oracle_export_log.txt`.

### 2.3 Import process
The MongoDB import was carried out with the following command:
```powershell
python scripts/import_to_mongo.py
```

The import script reads NDJSON files, drops target collections for reproducible reruns, and inserts data in 5,000-row batches via `pymongo`. Import counts matched export counts across all nine collections.

**Figure 2:** MongoDB import document counts by collection. Full output in `output_logs/02_mongo_import_log.txt`.

### 2.4 MongoDB Compass verification
After bulk import, MongoDB Compass was used to verify the local MongoDB deployment at `mongodb://localhost:27017`, inspect the `ev_charging_nosql` database, confirm the nine imported collections, and capture visual evidence of the migrated dataset. The verification step established that the MongoDB database reflected the intended Oracle export scope before the query workload was evaluated.

The exported NDJSON files are also compatible with manual Compass import, because each line represents one complete JSON document. The format is therefore appropriate both for scripted bulk loading and for GUI-based verification of the same data-transfer process (MongoDB Inc., n.d.-c).

### 2.5 Query execution environment
The MongoDB operations were evaluated in MongoDB Compass after import. Document filters and document-level updates were examined in the `Documents` view, index definitions were created and verified in the `Indexes` view, and multi-stage analytical queries were evaluated in the `Aggregations` view. The embedded MongoDB shell was used when an exact JavaScript command was required for reproducibility.

The JavaScript files reproduced in the appendix record the same query definitions used during evaluation. They provide a textual audit trail for the GUI-based operations and make the results reproducible outside the Compass interface.

### 2.6 Post-import integrity validation
Post-import parity was validated in Compass by checking the database and collection list, document counts, and sample documents. The same counts were also kept in `output_logs/02_mongo_import_log.txt` as reproducible evidence.

## 3. MongoDB Queries: Formulation, Code, Results, and Explanation
The ten-query workload was evaluated in MongoDB Compass. The first two queries are DDL-style index definitions, the next two demonstrate document updates and reversible data manipulation, and the remaining queries analyse the migrated EV-charging data through aggregation pipelines. The query set therefore covers both the operational and analytical requirements of the assignment.

### 3.1 Q1 (DDL): Session-status index
The first DDL operation creates a compound index for a common monitoring pattern: filtering charging sessions by status and then narrowing or ordering those sessions by start time.

```javascript
db.charging_sessions.createIndex(
  { session_status: 1, session_start: 1 },
  { name: "idx_cs_status_start" }
)
```

The order of the fields is deliberate. `session_status` appears first because it is the main equality condition in many operational checks, while `session_start` supports time-based sorting or range filtering within the selected status group. Once created, the index provides a physical access path for status-and-date queries. Its creation is shown in the DDL/DML evidence figure and can also be verified from the Compass `Indexes` view of `charging_sessions`.

### 3.2 Q2 (DDL): Meter-reading index
The second DDL operation supports telemetry lookup. Meter readings are meaningful only when interpreted in relation to a particular charging session and in the order in which the readings were recorded.

```javascript
db.meter_readings.createIndex(
  { session_id: 1, reading_time: 1 },
  { name: "idx_mr_session_time" }
)
```

The index first groups records by `session_id` and then orders them by `reading_time`. That ordering matches a practical diagnostic task: reviewing the metering timeline of one charging session. The successful index creation is included in the DDL/DML evidence and is visible in the Compass `Indexes` view for `meter_readings`.

### 3.3 Q3 (DML): Targeted session-status update
The third query demonstrates a controlled update of one real charging-session document. It models a situation where an in-progress session is later classified as failed and the pending payment is waived.

```javascript
const q3Target = db.charging_sessions.findOne(
  { session_status: "STARTED" },
  { _id: 1, session_id: 1, session_start: 1 }
)

printjson(
  db.charging_sessions.updateOne(
    { _id: q3Target._id },
    { $set: { session_status: "FAILED", payment_status: "WAIVED" } }
  )
)
```

The query first selects one session with status `STARTED`, then updates that exact document by `_id`. Targeting the `_id` avoids accidental updates to multiple active sessions and makes the mutation auditable. The result confirms that one document was matched and modified, and the changed document is captured in the DDL/DML evidence for the `charging_sessions` collection.

### 3.4 Q4 (DML): Bulk status-based update plus reversible insert/delete
The fourth query demonstrates broader DML behavior. It first applies a conditional bulk update to failed sessions that still have pending payment, then performs a temporary insert/delete operation on the maintenance-ticket collection.

```javascript
printjson(
  db.charging_sessions.updateMany(
    { session_status: "FAILED", payment_status: "PENDING" },
    { $set: { payment_status: "WAIVED" } }
  )
)

const ins = db.maintenance_tickets.insertOne({
  ticket_id: 9999991,
  station_id: 1,
  connector_id: 1,
  issue_type: "TEST_INSERT",
  issue_status: "OPEN",
  created_at: new Date(),
})
printjson(ins)
printjson(db.maintenance_tickets.deleteOne({ _id: ins.insertedId }))
```

The `updateMany` filter limits the bulk change to failed sessions whose payment status is still `PENDING`, after which those records are marked as `WAIVED`. The maintenance-ticket insert/delete pair verifies that new documents can be added and removed without leaving artificial test data in the final dataset. The DDL/DML evidence figure records both the conditional update and the reversible write operation.

**Figure 3:** DDL index creation and DML update results (Q1–Q4). Full output in `output_logs/03_queries_output.txt`.

### 3.5 Q5: Session status distribution
Q5 summarizes the operational state of the charging-session collection by counting how many sessions fall into each status category.

```javascript
printjson(
  db.charging_sessions.aggregate([
    { $group: { _id: "$session_status", cnt: { $sum: 1 } } },
    { $sort: { cnt: -1 } },
  ]).toArray()
)
```

The `$group` stage counts documents by `session_status`, and `$sort` orders the categories from most to least frequent. The result shows `COMPLETED` as the largest category, indicating that most imported sessions reached a successful final state. The same output is included in the Q5-Q6 evidence figure.

### 3.6 Q6: Top stations by connector count
The sixth query shifts attention from charging sessions to infrastructure capacity. It ranks stations by the number of connectors assigned to them.

```javascript
printjson(
  db.connectors.aggregate([
    { $group: { _id: "$station_id", connectors: { $sum: 1 } } },
    { $sort: { connectors: -1, _id: 1 } },
    { $limit: 5 },
  ]).toArray()
)
```

The aggregation groups connector records by `station_id`, counts the connectors in each group, sorts the stations by capacity, and returns the top five. The result identifies where connector capacity is most concentrated, which is relevant for infrastructure planning and utilization analysis. The output is shown with Q5 in the simple-query evidence figure.

**Figure 4:** Session status distribution (Q5) and top stations by connector count (Q6). Full output in `output_logs/03_queries_output.txt`.

### 3.7 Q7 (Complex): Monthly completed-session energy totals
Q7 is the first complex analytical query. It calculates the monthly energy delivered by completed charging sessions, turning raw session records into a time-series summary.

```javascript
printjson(
  db.charging_sessions.aggregate([
    { $match: { session_status: "COMPLETED" } },
    {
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
      $group: {
        _id: "$session_month",
        total_kwh: { $sum: "$energy_kwh" },
        sessions: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]).toArray()
)
```

The pipeline first keeps only completed sessions. It then converts the exported date string into a MongoDB date value, derives a monthly key, groups sessions by that month, and sums delivered energy. Because the stages combine filtering, date conversion, field derivation, grouping, and sorting, the query satisfies the assignment's requirement for a complex MongoDB aggregation. The result provides a month-by-month view of completed charging demand across the imported period.

**Figure 5:** Monthly completed-session energy totals (Q7). Full output in `output_logs/03_queries_output.txt`.

### 3.8 Q8 (Complex): Most-used connector ranking
Q8 ranks connectors by completed-session usage and associated revenue. It is useful for identifying heavily used connectors and possible pressure points in the charging network.

```javascript
printjson(
  db.charging_sessions.aggregate([
    { $match: { session_status: "COMPLETED" } },
    {
      $group: {
        _id: "$connector_id",
        completed_sessions: { $sum: 1 },
        total_revenue: { $sum: "$total_cost" },
      },
    },
    { $match: { completed_sessions: { $gte: 25 } } },
    { $sort: { completed_sessions: -1 } },
    { $limit: 15 },
  ]).toArray()
)
```

The first `$match` restricts the analysis to completed sessions. The `$group` stage then calculates both usage count and total revenue per connector. A second `$match` works like a SQL `HAVING` clause by keeping only connectors with at least twenty-five completed sessions, after which the result is sorted and limited to the top fifteen connectors. The output therefore combines operational load and financial contribution in one ranking.

**Figure 6:** Most-used connector ranking by completed-session count and revenue (Q8). Full output in `output_logs/03_queries_output.txt`.

### 3.9 Q9 (Complex): Unpaid session details with customer lookup
Q9 uses a join-like aggregation to identify completed sessions that still have pending payment and attach customer details to each result.

```javascript
printjson(
  db.charging_sessions.aggregate([
    { $match: { session_status: "COMPLETED", payment_status: "PENDING" } },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "customer_id",
        as: "customer",
      },
    },
    { $unwind: "$customer" },
    {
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
)
```

The pipeline begins with completed sessions whose payment status is `PENDING`. `$lookup` then enriches those sessions with matching customer records, `$unwind` turns the lookup array into a single customer object, and `$project` keeps only the fields needed for review. Finally, the records are sorted by `total_cost` and limited to the twenty highest-value unpaid sessions. The result is a practical payment-review list rather than a raw technical dump.

**Figure 7:** Unpaid completed-session details with customer names (Q9). Full output in `output_logs/03_queries_output.txt`.

### 3.10 Q10: Average completed-session metrics by tariff
The final query compares average energy and cost values across tariff categories. It connects session-level charging activity with tariff metadata so that the result can be interpreted using tariff names rather than only numeric IDs.

```javascript
printjson(
  db.charging_sessions.aggregate([
    { $match: { session_status: "COMPLETED" } },
    {
      $group: {
        _id: "$tariff_id",
        avg_energy_kwh: { $avg: "$energy_kwh" },
        avg_total_cost: { $avg: "$total_cost" },
        sessions: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: "tariffs",
        localField: "_id",
        foreignField: "tariff_id",
        as: "tariff",
      },
    },
    { $unwind: { path: "$tariff", preserveNullAndEmptyArrays: true } },
    {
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
)
```

The query first keeps completed sessions and groups them by `tariff_id`, calculating average energy, average total cost, and the number of sessions in each tariff group. `$lookup` brings in the corresponding tariff document, while `$project` formats the output and rounds the averages for readability. The result is a tariff-level summary that is easier to interpret than a grouping based only on raw tariff identifiers.

**Figure 8:** Average completed-session energy and cost by tariff (Q10). Full output in `output_logs/03_queries_output.txt`.

## 4. Oracle vs MongoDB: Differences, Benefits, and Drawbacks
The earlier Oracle EV Charging Network implementation serves as the relational baseline. It contains the same core domain entities as the MongoDB version: customers, vehicles, stations, connectors, tariffs, charging sessions, meter readings, maintenance tickets, and session audit records. The Oracle version also includes range partitioning on `charging_sessions(session_start)`, clustered storage for `stations` and `connectors`, two reporting views, a function, a procedure, a trigger, custom indexes, and execution-plan evidence. The MongoDB version stores the migrated data in document collections and uses MongoDB Compass for index creation, document updates, and aggregation pipelines.

### 4.1 Data model and integrity
Oracle offers tighter relational integrity. In the Oracle implementation, `charging_sessions` is the central transactional table and is connected to customers, vehicles, connectors, and tariffs through foreign-key relationships. `meter_readings` and `session_audit_log` also reference charging sessions, so Oracle can enforce relationship correctness at the database level through its relational constraint model (Oracle Corporation, 2025a). In the EV domain, this matters because a charging session should not refer to a nonexistent customer, vehicle, connector, or tariff.

MongoDB is more flexible but delegates more responsibility to the loading process and application logic. The MongoDB collections preserve the same business fields, but there is no built-in foreign-key enforcement between `charging_sessions.customer_id` and `customers.customer_id`. The document structure can evolve more easily during analytical exploration, but consistency must be checked through import validation and careful query design rather than enforced automatically by the DBMS (MongoDB Inc., n.d.-b; Cattell, 2011).

### 4.2 Query style and analytical work
Oracle SQL expresses relationships declaratively through joins, views, and subqueries. The Oracle implementation includes `vw_completed_session_details`, which joins sessions with customers, vehicles, connectors, stations, and tariffs, and `vw_high_utilization_connectors`, which combines station and connector data with grouped session statistics. These views make repeated analytical questions reusable.

MongoDB expresses equivalent work as explicit aggregation pipelines. For example, Q9 uses `$match`, `$lookup`, `$unwind`, `$project`, `$sort`, and `$limit` to produce unpaid-session details with customer names. The pattern mirrors a SQL join-and-sort report, but the pipeline exposes each transformation as a separate stage. Q10 similarly groups completed sessions by tariff and uses `$lookup` to attach tariff names. The benefit is interpretability during analytical construction; the drawback is that complex pipelines can become longer than equivalent SQL statements (MongoDB Inc., n.d.-a).

### 4.3 Physical design and performance
The Oracle implementation demonstrates deeper physical database design. `charging_sessions` is range-partitioned by `session_start`, which supports time-window reports and partition pruning. The Oracle execution-plan evidence shows a comparison query improving from cost `445` without effective index usage to cost `30` with indexes, and it also shows partition pruning on the session table. For this workload, that is a clear Oracle advantage: the optimizer, partitioning, statistics, hints, and execution plans provide detailed control and diagnostic feedback for high-volume workloads (Oracle Corporation, 2025c; Oracle Corporation, 2025d).

MongoDB also uses indexes, although the index design in this implementation is simpler. Q1 creates `idx_cs_status_start` on `charging_sessions(session_status, session_start)`, and Q2 creates `idx_mr_session_time` on `meter_readings(session_id, reading_time)`. These indexes support the same general access patterns as the Oracle indexes: status/date filtering and session-time telemetry lookup. The index definitions are visible in Compass, but MongoDB does not reproduce the Oracle implementation's full partition-pruning and cost-comparison experiment.

### 4.4 Business logic and transactions
Oracle is better suited when business rules must reside inside the database. The Oracle implementation defines `fn_calculate_session_cost`, `sp_review_unpaid_sessions`, and `trg_session_status_change`. The trigger records status changes in `session_audit_log` and updates connector state when sessions complete, fail, or cancel. As a result, audit and connector-status logic remain close to the data and execute transactionally inside Oracle (Oracle Corporation, 2025b).

The MongoDB implementation demonstrates DML with document updates and insert/delete operations, but it does not move the full PL/SQL business layer into MongoDB. That difference reflects the role assigned to MongoDB in the assignment: a NoSQL analytical and operational representation of migrated Oracle data. MongoDB can support multi-document transactions, but those are explicit application/session constructs rather than the default style used here. The contrast aligns with a broader distributed-systems trade-off: systems that emphasize flexible scaling and availability often require more explicit design around consistency boundaries (Gilbert & Lynch, 2002; Brewer, 2012).

### 4.5 Summary of benefits and drawbacks
Oracle benefits in this implementation:
- Strong foreign-key and constraint enforcement across the EV schema.
- Rich database-side business logic through functions, procedures, and triggers.
- Advanced physical design through partitioning, clustered storage, optimizer statistics, and execution plans.
- Clear performance experiment evidence from the index and partition-pruning comparison.

Oracle drawbacks in this implementation:
- More rigid schema evolution; structural changes require explicit DDL and careful dependency management.
- Analytical reshaping across many joins can be heavier to experiment with than a Compass aggregation pipeline.
- The Oracle implementation needs more DBMS-specific scripting knowledge, especially for PL/SQL, partitioning, and execution plans.

MongoDB benefits in this implementation:
- Flexible document collections mapped cleanly from the Oracle-exported NDJSON files.
- Compass provides clear visual evidence for document inspection, index creation, document updates, and aggregation outputs.
- Aggregation pipelines make exploratory analytics such as Q7-Q10 easy to stage, inspect, and present.
- `$lookup` supports join-like enrichment when normalized collections are still useful.

MongoDB drawbacks in this implementation:
- No declarative foreign-key enforcement between collections.
- Application or migration logic must protect cross-collection consistency.
- Complex pipelines can become verbose, and advanced physical optimization evidence is less explicit than Oracle execution-plan analysis.
- Database-side business logic is less central here than in the Oracle implementation.

Overall, Oracle is better suited as the authoritative transactional system for this EV charging network, while MongoDB is better suited as a flexible NoSQL layer for inspecting and aggregating the migrated data. The two systems therefore complement each other: Oracle validates and governs the relational source, while MongoDB makes the migrated operational data easier to inspect, filter, and aggregate.

## 5. Language Model Usage Statement
An OpenAI language model was used only to review and improve the written NoSQL assignment. The database choice, migration, MongoDB operations, query results, screenshots, and evidence were completed independently before this review.

1. Model name and version  
   OpenAI ChatGPT / Codex-style assistant, based on the GPT-5 model family, was used. The exact backend version was not exposed in the local interface, so it is documented at model-family level.

2. Prompt(s) used  
   Representative prompts included: "Review the NoSQL assignment requirements and identify any missing documentation elements based on the implemented MongoDB work."; "Revise the migration and query-execution description so that MongoDB Compass is presented as the main working environment, while Python is described only as the Oracle export and MongoDB import bridge."; "Strengthen the Oracle and MongoDB comparison by using concrete implementation evidence, including Oracle constraints, partitioning, clustered storage, PL/SQL objects, execution-plan evidence, MongoDB collections, indexes, document filters, and aggregation pipelines."; and "Prepare a language-model usage disclosure that clearly separates editorial assistance from database implementation and empirical evidence."

3. How the output was used in the submitted work  
   The model output was used as an editorial and verification aid. It helped refine the explanation of the Oracle-to-MongoDB migration procedure, clarify the MongoDB Compass execution process, improve the academic structure and tone of the report, make the Oracle-versus-MongoDB comparison more specific, and organize the appendix, figure placeholders, and disclosure statement. The model was not used to generate the dataset, execute database commands, create MongoDB collections, produce screenshots, calculate query results, or supply empirical performance evidence.

4. How the output was validated  
   All model-assisted wording was manually checked against the assignment instructions, the Oracle export script, the MongoDB import script, MongoDB Compass verification, MongoDB query definitions, saved export/import/query-output logs, generated figures, and the earlier Oracle implementation used as the relational comparison baseline. No technical claim, row count, query result, comparison point, or performance statement was accepted solely from model output. Unsupported or overly general wording was revised or removed.

## 6. References
1. Cattell, R. (2011). Scalable SQL and NoSQL data stores. *ACM SIGMOD Record*, 39(4), 12-27. https://doi.org/10.1145/1978915.1978919
2. Gilbert, S., & Lynch, N. (2002). Brewer's conjecture and the feasibility of consistent, available, partition-tolerant web services. *ACM SIGACT News*, 33(2), 51-59. https://doi.org/10.1145/564585.564601
3. Brewer, E. A. (2012). CAP twelve years later: How the "rules" have changed. *Computer*, 45(2), 23-29. https://doi.org/10.1109/MC.2012.37
4. MongoDB Inc. (n.d.-a). Aggregation pipeline. In *MongoDB Manual*. Retrieved April 2026, from https://www.mongodb.com/docs/manual/core/aggregation-pipeline/
5. MongoDB Inc. (n.d.-b). Data modeling. In *MongoDB Manual*. Retrieved April 2026, from https://www.mongodb.com/docs/current/data-modeling/
6. Oracle Corporation. (2025a). *Oracle Database Concepts, 19c*. https://docs.oracle.com/en/database/oracle/oracle-database/19/cncpt.pdf
7. Oracle Corporation. (2025b). Transactions. In *Oracle Database Concepts*. https://docs.oracle.com/en/database/oracle/oracle-database/19/cncpt/transactions.html
8. MongoDB Inc. (n.d.-c). Import and export data. In *MongoDB Compass Documentation*. Retrieved April 2026, from https://www.mongodb.com/docs/compass/current/import-export/
9. Oracle Corporation. (2025c). *Oracle Database SQL Language Reference, 19c*. https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/
10. Oracle Corporation. (2025d). *Oracle Database VLDB and Partitioning Guide, 19c*. https://docs.oracle.com/en/database/oracle/oracle-database/19/vldbg/

## 7. Appendix (Evidence, GUI Procedure, and Code)

The appendix records the evidence trail for assessment while keeping the main report focused on design choices, query interpretation, and comparison. Python appears here only as the migration bridge between Oracle and MongoDB. The MongoDB database work itself was performed through MongoDB Compass: index creation, DML-style document changes, filters, and aggregation pipelines were all evaluated through the GUI.

### 7.1 MongoDB Compass evidence procedure

- Connect in MongoDB Compass using `mongodb://localhost:27017`.
- Open database `ev_charging_nosql`.
- Use the collection list to verify that `customers`, `vehicles`, `stations`, `connectors`, `tariffs`, `charging_sessions`, `meter_readings`, `maintenance_tickets`, and `session_audit_log` exist after import.
- Run Q1 and Q2 in the relevant collection `Indexes` tab by creating the compound indexes described in the query section.
- Run Q3 and Q4 in the `Documents` tab by using Compass document filters and update/delete/insert controls.
- Run Q5 to Q10 in the `Aggregations` tab or the embedded Compass shell, then compare the outputs with the saved evidence figures.

### 7.2 Reproducibility artifacts

- `Instructions.md`: assignment brief used to validate the required deliverables.
- `PLAN.md`: planning record for export, import, Compass query execution, evidence, and final documentation.
- `scripts/export_oracle_to_json.py`: Oracle-to-NDJSON export bridge.
- `scripts/import_to_mongo.py`: NDJSON-to-MongoDB bulk import bridge.
- `queries/00_run_all_queries.js`: reproducible Q1-Q10 operation listing.
- `queries/01_ddl_dml.js`: DDL and DML operation listing.
- `queries/02_simple_queries.js`: simple aggregation query listing.
- `queries/03_complex_queries.js`: complex aggregation query listing.
- `docs/llm_usage.md`: standalone language-model usage disclosure adapted from the earlier Oracle disclosure format.
- `docs/final_documentation.md`: source report.
- `docs/EV_Charging_NoSQL_Project_Documentation.docx`: generated submission document with an automated Word table of contents.

### 7.3 Saved evidence

- `output_logs/01_oracle_export_log.txt`: Oracle export row counts.
- `output_logs/02_mongo_import_log.txt`: MongoDB import counts.
- `output_logs/03_queries_output.txt`: Q1-Q10 query execution evidence.

### 7.4 Visual material

- `fig_export_log.png`: Oracle export evidence.
- `fig_import_log.png`: MongoDB import evidence.
- `fig_ddl_dml.png`: DDL and DML output evidence.
- `fig_simple_query.png`: Q5-Q6 output evidence.
- `fig_q7.png`: Q7 complex aggregation evidence.
- `fig_q8.png`: Q8 complex aggregation evidence.
- `fig_q9.png`: Q9 `$lookup` aggregation evidence.
- `fig_validation.png`: Q10 tariff-enriched aggregation evidence.

### 7.5 GUI screenshot placeholders

The following figures present the MongoDB Compass GUI evidence for each database operation. Compass screenshots are to be inserted at these positions before final submission.

**Figure 9:** Compass database overview — `ev_charging_nosql` database with all nine imported collections visible.

**Figure 10:** Compass `Indexes` tab — `charging_sessions` collection after creation of index `idx_cs_status_start` (Q1).

**Figure 11:** Compass `Indexes` tab — `meter_readings` collection after creation of index `idx_mr_session_time` (Q2).

**Figure 12:** Compass `Documents` tab — `charging_sessions` collection showing the Q3 targeted session-status update result.

**Figure 13:** Compass `Documents` tab — Q4 bulk update confirmation and reversible maintenance-ticket insert/delete evidence.

**Figure 14:** Compass `Aggregations` tab — Q5 session-status distribution pipeline and result.

**Figure 15:** Compass `Aggregations` tab — Q6 top five stations by connector count pipeline and result.

**Figure 16:** Compass `Aggregations` tab — Q7 monthly completed-session energy totals pipeline and result.

**Figure 17:** Compass `Aggregations` tab — Q8 most-used connector ranking pipeline and result.

**Figure 18:** Compass `Aggregations` tab — Q9 unpaid session details with customer lookup pipeline and result.

**Figure 19:** Compass `Aggregations` tab — Q10 tariff-enriched average completed-session metrics pipeline and result.

### 7.6 Code listings

The code listings below are included as reproducibility evidence. MongoDB Compass was the primary interface for inspection, filtering, aggregation, index creation, and screenshot capture, while the scripts provide a repeatable record of the migration and query definitions.

`scripts/export_oracle_to_json.py` extracts the Oracle EV-charging tables into newline-delimited JSON. Its main responsibilities are connecting to Oracle, reading each source table, converting Oracle values such as dates and decimals into JSON-safe values, writing one document per line, and saving an export log. For that reason, it belongs to the data-transfer stage rather than the MongoDB analysis stage.

`scripts/import_to_mongo.py` loads the exported NDJSON files into MongoDB collections. It maps each file to the matching collection name, clears the target collection when a clean reload is needed, inserts the documents in batches, and records the import count. The script explains how the Compass-visible collections were populated and why the document counts match the export log.

The files in `queries/` document the MongoDB workload. `01_ddl_dml.js` contains index creation and update examples, `02_simple_queries.js` contains simpler aggregations such as status counts and connector totals, and `03_complex_queries.js` contains richer analytical pipelines with grouping, date conversion, filtering, and `$lookup` joins. These same query ideas can be run in Compass by using the `Documents` filter bar for simple filters and the `Aggregations` tab for multi-stage pipelines.

#### 7.6.1 scripts/export_oracle_to_json.py

```python
from __future__ import annotations

import datetime as dt
import decimal
import getpass
import json
import os
from pathlib import Path
from typing import Any

import oracledb

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
LOG_FILE = ROOT / "output_logs" / "01_oracle_export_log.txt"

TABLES = [
    "CUSTOMERS",
    "VEHICLES",
    "STATIONS",
    "CONNECTORS",
    "TARIFFS",
    "CHARGING_SESSIONS",
    "METER_READINGS",
    "MAINTENANCE_TICKETS",
    "SESSION_AUDIT_LOG",
]


def to_json_value(value: Any) -> Any:
    """Convert Oracle-returned values into JSON-serializable Python values."""
    if value is None:
        return None
    if isinstance(value, decimal.Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, (dt.date, dt.datetime)):
        return value.isoformat()
    return value


def get_connection() -> oracledb.Connection:
    """Create an Oracle connection from env vars, prompting if credentials are missing."""
    user = os.getenv("ORACLE_USER", "").strip()
    password = os.getenv("ORACLE_PASSWORD", "")
    host = os.getenv("ORACLE_HOST", "").strip()
    port = os.getenv("ORACLE_PORT", "").strip()
    service = os.getenv("ORACLE_SERVICE", "").strip()
    tcp_timeout = float(os.getenv("ORACLE_TCP_CONNECT_TIMEOUT", "5"))

    if not user:
        user = input("Oracle username: ").strip()
    if not password:
        password = getpass.getpass("Oracle password: ")
    if not host:
        host = input("Oracle host [localhost]: ").strip() or "localhost"
    if not port:
        port = input("Oracle port [2001]: ").strip() or "2001"
    if not service:
        service = input("Oracle service [aramis]: ").strip() or "aramis"

    if not user or not password:
        raise RuntimeError("Oracle username and password are required before running export.")

    dsn = f"{host}:{port}/{service}"
    print(f"Connecting to Oracle at {host}:{port}/{service} ...")
    return oracledb.connect(
        user=user,
        password=password,
        dsn=dsn,
        disable_oob=True,
        tcp_connect_timeout=tcp_timeout,
    )


def main() -> int:
    """Export every source table and record the row counts in a log file."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    LOG_FILE.parent.mkdir(parents=True, exist_ok=True)

    log_lines: list[str] = []

    with get_connection() as conn:
        with conn.cursor() as cur:
            for table in TABLES:
                outfile = DATA_DIR / f"{table.lower()}.ndjson"
                cur.execute(f"SELECT * FROM {table}")
                columns = [d[0].lower() for d in cur.description]
                row_count = 0

                with outfile.open("w", encoding="utf-8") as f:
                    while True:
                        batch = cur.fetchmany(5000)
                        if not batch:
                            break
                        for row in batch:
                            doc = {
                                col: to_json_value(val)
                                for col, val in zip(columns, row)
                            }
                            f.write(json.dumps(doc, ensure_ascii=False) + "\n")
                            row_count += 1

                log_lines.append(f"{table}: exported {row_count} row(s) -> {outfile.name}")

    LOG_FILE.write_text("\n".join(log_lines), encoding="utf-8")
    print("\n".join(log_lines))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

#### 7.6.2 scripts/import_to_mongo.py

```python
from __future__ import annotations

import json
import os
from pathlib import Path

from pymongo import MongoClient

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
LOG_FILE = ROOT / "output_logs" / "02_mongo_import_log.txt"

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB = os.getenv("MONGO_DB", "ev_charging_nosql")


def main() -> int:
    client = MongoClient(MONGO_URI)
    db = client[MONGO_DB]

    logs: list[str] = [f"Mongo URI: {MONGO_URI}"]

    try:
        for file in sorted(DATA_DIR.glob("*.ndjson")):
            coll = db[file.stem]
            coll.drop()

            inserted = 0
            batch: list[dict] = []

            with file.open("r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    batch.append(json.loads(line))
                    if len(batch) >= 5000:
                        coll.insert_many(batch, ordered=False)
                        inserted += len(batch)
                        batch = []

            if batch:
                coll.insert_many(batch, ordered=False)
                inserted += len(batch)

            logs.append(f"{file.stem}: inserted {inserted} document(s)")
    finally:
        client.close()

    LOG_FILE.write_text("\n".join(logs), encoding="utf-8")
    print("\n".join(logs))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

#### 7.6.3 queries/00_run_all_queries.js

```javascript
use("ev_charging_nosql");

// Execute the query scripts in the same order used in the documentation.
print("\n=== RUNNING 01_ddl_dml.js ===");
load("queries/01_ddl_dml.js");

print("\n=== RUNNING 02_simple_queries.js ===");
load("queries/02_simple_queries.js");

print("\n=== RUNNING 03_complex_queries.js ===");
load("queries/03_complex_queries.js");
```

#### 7.6.4 queries/01_ddl_dml.js

```javascript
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
```

#### 7.6.5 queries/02_simple_queries.js

```javascript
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
```

#### 7.6.6 queries/03_complex_queries.js

```javascript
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
```
