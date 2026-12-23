import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
import openpyxl
import pytest

BACKEND_URL = os.environ.get("BACKEND_URL", "http://127.0.0.1:8000").rstrip("/")
REPORT_PATH = Path(__file__).parent / "backend_report.xlsx"
RESULTS = []

# (method, path, expected_status_codes)
ENDPOINTS = [
    ("GET", "/", (200,)),
    ("GET", "/docs", (200,)),
    ("GET", "/openapi.json", (200,)),
    ("GET", "/favicon.ico", (204, 200)),
    ("GET", "/api/health", (200, 404)),
    ("GET", "/api/history", (200, 401, 403)),
    ("GET", "/api/reports", (200, 401, 403, 404)),
]

# 7 endpoints * 144 iterations = 1,008 test cases
LOAD_ITERATIONS = list(range(1, 145))


@pytest.fixture(scope="session", autouse=True)
def excel_report():
    yield
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Backend API Results"
    ws.append(["Method", "Endpoint", "Iteration", "StatusCode", "Result", "ResponseTimeSec", "Error", "TimestampUTC"])
    for row in RESULTS:
        ws.append(row)
    wb.save(REPORT_PATH)


@pytest.mark.parametrize("iteration", LOAD_ITERATIONS)
@pytest.mark.parametrize("method,path,expected_codes", ENDPOINTS)
def test_backend_endpoint(method, path, expected_codes, iteration):
    url = f"{BACKEND_URL}{path}"
    status_code = None
    result = "PASS"
    error_msg = ""
    elapsed = 0.0

    req = urllib.request.Request(url, method=method)
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            status_code = resp.status
    except urllib.error.HTTPError as exc:
        status_code = exc.code
    except Exception as exc:
        elapsed = time.perf_counter() - start
        result = "FAIL"
        error_msg = str(exc)
        RESULTS.append([
            method, path, iteration, status_code, result,
            round(elapsed, 4), error_msg, datetime.now(timezone.utc).isoformat(),
        ])
        raise

    elapsed = time.perf_counter() - start
    try:
        assert status_code in expected_codes, (
            f"Unexpected status {status_code} for {method} {path} (expected {expected_codes})"
        )
    except AssertionError as exc:
        result = "FAIL"
        error_msg = str(exc)
        raise
    finally:
        RESULTS.append([
            method, path, iteration, status_code, result,
            round(elapsed, 4), error_msg, datetime.now(timezone.utc).isoformat(),
        ])
