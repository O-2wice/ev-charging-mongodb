"""Export Oracle source tables to NDJSON files for the MongoDB pipeline."""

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
