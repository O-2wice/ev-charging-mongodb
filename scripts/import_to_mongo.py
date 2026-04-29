"""Import exported NDJSON files into MongoDB collections."""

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
    """Drop and reload each collection from the matching NDJSON file."""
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
