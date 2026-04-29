"""
Export Oracle source tables to NDJSON files for MongoDB import.

Usage
-----
    python scripts/export_oracle_to_json.py

Environment variables (all optional — script prompts for missing values):
    ORACLE_USER               Oracle username
    ORACLE_PASSWORD           Oracle password
    ORACLE_HOST               Oracle host          (default: localhost)
    ORACLE_PORT               Oracle listener port  (default: 2001)
    ORACLE_SERVICE            Oracle service name   (default: aramis)
    ORACLE_TCP_CONNECT_TIMEOUT  Connection timeout in seconds (default: 5)

Output
------
    data/<table_name>.ndjson          One file per source table, one JSON
                                       object per line (NDJSON format).
    output_logs/01_oracle_export_log.txt  Row counts for parity checking.

Notes
-----
    NDJSON is chosen over a single JSON array so that each line maps
    directly to one MongoDB document.  The format allows streaming export
    from Oracle and streaming import into MongoDB without holding the full
    table in memory.  Batch size of 5,000 rows balances memory usage
    against round-trip overhead for large tables such as charging_sessions
    (100,000 rows) and meter_readings (110,000 rows).
"""

from __future__ import annotations

import datetime as dt
import decimal
import getpass
import json
import os
from pathlib import Path
from typing import Any

import oracledb

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
LOG_FILE = ROOT / "output_logs" / "01_oracle_export_log.txt"

# ---------------------------------------------------------------------------
# Source tables — exported in this order to match the MongoDB import sequence.
# ---------------------------------------------------------------------------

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


# ---------------------------------------------------------------------------
# Type conversion
# ---------------------------------------------------------------------------

def to_json_value(value: Any) -> Any:
    """Convert Oracle-returned values into JSON-serializable Python values.

    Oracle's cx_Oracle / python-oracledb drivers can return types that the
    standard ``json`` module cannot serialize:
      - ``decimal.Decimal`` from NUMBER columns
      - ``datetime.date`` / ``datetime.datetime`` from DATE / TIMESTAMP columns

    Whole-number Decimals are converted to ``int`` to avoid trailing ``.0``
    in the output JSON.  Dates are converted to ISO-8601 strings so they
    survive round-trip serialization and can be parsed by MongoDB's
    ``$toDate`` operator during aggregation.
    """
    if value is None:
        return None
    if isinstance(value, decimal.Decimal):
        # Preserve integer semantics for ID columns (no fractional part).
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, (dt.date, dt.datetime)):
        # ISO-8601 strings are portable across JSON consumers and can be
        # converted back to BSON dates inside MongoDB aggregation pipelines.
        return value.isoformat()
    return value


# ---------------------------------------------------------------------------
# Connection
# ---------------------------------------------------------------------------

def get_connection() -> oracledb.Connection:
    """Create an Oracle connection from environment variables.

    Reads credentials from environment variables first; interactively
    prompts for any value that is missing.  This allows the script to run
    non-interactively in CI environments while remaining usable from the
    command line without a pre-configured ``.env`` file.
    """
    user     = os.getenv("ORACLE_USER",     "").strip()
    password = os.getenv("ORACLE_PASSWORD", "")
    host     = os.getenv("ORACLE_HOST",     "").strip()
    port     = os.getenv("ORACLE_PORT",     "").strip()
    service  = os.getenv("ORACLE_SERVICE",  "").strip()
    tcp_timeout = float(os.getenv("ORACLE_TCP_CONNECT_TIMEOUT", "5"))

    # Prompt interactively for any credential or connection detail not set
    # as an environment variable.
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
        disable_oob=True,          # Disable out-of-band break signals (thin mode).
        tcp_connect_timeout=tcp_timeout,
    )


# ---------------------------------------------------------------------------
# Main export loop
# ---------------------------------------------------------------------------

def main() -> int:
    """Export every source table and record the row counts in a log file.

    For each table in TABLES:
      1. Execute ``SELECT * FROM <table>`` using the Oracle cursor.
      2. Fetch rows in batches of 5,000 to limit peak memory consumption.
      3. Convert each row to a JSON-safe dict and write one NDJSON line.
      4. Append a count summary line to the log for post-import verification.

    Returns 0 on success (compatible with ``sys.exit``).
    """
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    LOG_FILE.parent.mkdir(parents=True, exist_ok=True)

    log_lines: list[str] = []

    with get_connection() as conn:
        with conn.cursor() as cur:
            for table in TABLES:
                outfile = DATA_DIR / f"{table.lower()}.ndjson"

                # SELECT * is intentional: the script exports the full table
                # without a schema-specific column list so it remains valid
                # if columns are added to the source schema.
                cur.execute(f"SELECT * FROM {table}")
                columns = [d[0].lower() for d in cur.description]
                row_count = 0

                with outfile.open("w", encoding="utf-8") as f:
                    while True:
                        # fetchmany avoids loading the full table into RAM
                        # while keeping network round-trips low.
                        batch = cur.fetchmany(5000)
                        if not batch:
                            break
                        for row in batch:
                            doc = {
                                col: to_json_value(val)
                                for col, val in zip(columns, row)
                            }
                            # ensure_ascii=False preserves Unicode characters
                            # in name fields without escaping them.
                            f.write(json.dumps(doc, ensure_ascii=False) + "\n")
                            row_count += 1

                log_lines.append(f"{table}: exported {row_count} row(s) -> {outfile.name}")
                print(log_lines[-1])

    # Write the count summary once, after all tables are exported, so that
    # import_to_mongo.py can read the same file for parity verification.
    LOG_FILE.write_text("\n".join(log_lines), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
