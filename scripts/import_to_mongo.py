"""
Import exported NDJSON files into MongoDB collections.

Usage
-----
    python scripts/import_to_mongo.py

Environment variables (both optional):
    MONGO_URI   MongoDB connection string  (default: mongodb://localhost:27017)
    MONGO_DB    Target database name       (default: ev_charging_nosql)

Prerequisites
-------------
    Run ``scripts/export_oracle_to_json.py`` first so that the NDJSON files
    exist under ``data/``.

Output
------
    output_logs/02_mongo_import_log.txt   Per-collection document counts for
                                           parity verification against the
                                           Oracle export log.

Notes
-----
    Each collection is dropped before reload so that re-running the script
    produces a clean, reproducible state.  This makes the import log a
    reliable verification artifact: the counts reflect only the current
    import run, not accumulated inserts from earlier runs.

    ``ordered=False`` is used with ``insert_many`` so that MongoDB can
    parallelise inserts within a batch and skip individual malformed
    documents without aborting the entire batch — a safe default for bulk
    migration workloads where the source data has already been validated.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

from pymongo import MongoClient

# ---------------------------------------------------------------------------
# Paths and connection settings
# ---------------------------------------------------------------------------

ROOT     = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
LOG_FILE = ROOT / "output_logs" / "02_mongo_import_log.txt"

# Connection string and database name can be overridden via environment
# variables to target a non-local MongoDB deployment without editing code.
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB  = os.getenv("MONGO_DB",  "ev_charging_nosql")


# ---------------------------------------------------------------------------
# Main import loop
# ---------------------------------------------------------------------------

def main() -> int:
    """Drop and reload each collection from the matching NDJSON file.

    For each ``*.ndjson`` file found in ``data/``:
      1. Drop the existing collection to guarantee a clean, reproducible state.
      2. Read the file line by line, accumulating documents into 5,000-item
         batches that mirror the Oracle export batch size.
      3. Insert each batch with ``insert_many`` and reset the batch buffer.
      4. Flush any remaining documents after the final batch boundary.
      5. Log the inserted count for parity comparison with the export log.

    Returns 0 on success (compatible with ``sys.exit``).
    """
    client = MongoClient(MONGO_URI)
    db = client[MONGO_DB]

    # Record the connection target first so the log is self-contained.
    logs: list[str] = [f"Mongo URI: {MONGO_URI}"]

    try:
        # Process files in alphabetical order for a deterministic log sequence.
        for file in sorted(DATA_DIR.glob("*.ndjson")):
            coll = db[file.stem]

            # Drop before reload ensures the Compass document count equals the
            # Oracle export count and is not inflated by prior import runs.
            coll.drop()

            inserted = 0
            batch: list[dict] = []

            with file.open("r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        # Skip blank lines that may appear at the end of a file.
                        continue
                    batch.append(json.loads(line))
                    if len(batch) >= 5000:
                        # ordered=False allows MongoDB to parallelise inserts
                        # and continue past any individual malformed document.
                        coll.insert_many(batch, ordered=False)
                        inserted += len(batch)
                        batch = []  # Reset buffer for the next batch.

            # Flush the final partial batch after the file is exhausted.
            if batch:
                coll.insert_many(batch, ordered=False)
                inserted += len(batch)

            log_entry = f"{file.stem}: inserted {inserted} document(s)"
            logs.append(log_entry)
            print(log_entry)

    finally:
        # Always close the connection, even if an exception occurred mid-import.
        client.close()

    LOG_FILE.write_text("\n".join(logs), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
