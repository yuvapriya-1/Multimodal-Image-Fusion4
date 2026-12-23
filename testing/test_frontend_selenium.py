import os
import time
from datetime import datetime, timezone
from pathlib import Path
import openpyxl
import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

BASE_URL = os.environ.get("FRONTEND_URL", "http://localhost:8443").rstrip("/")
REPORT_PATH = Path(__file__).parent / "selenium_report.xlsx"
RESULTS = []

ROUTES = [
    "/",
    "/login",
    "/signup",
    "/privacy",
    "/terms",
    "/this-page-does-not-exist-404",
    "/app",
    "/app/new-fusion",
    "/app/results",
    "/app/history",
    "/app/reports",
    "/app/profile",
    "/app/settings",
    "/app/bot",
]

VIEWPORTS = [
    ("desktop", 1440, 900),
    ("tablet", 768, 1024),
    ("mobile", 390, 844),
]

# 14 routes * 3 viewports * 24 load iterations = 1,008 test cases
LOAD_ITERATIONS = list(range(1, 25))


@pytest.fixture(scope="session")
def driver():
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu")
    drv = webdriver.Chrome(options=opts)
    drv.set_page_load_timeout(15)
    yield drv
    drv.quit()
    _write_excel_report()


def _write_excel_report():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Selenium Results"
    ws.append(["Route", "Viewport", "Width", "Height", "Iteration", "Status", "LoadTimeSec", "Error", "TimestampUTC"])
    for row in RESULTS:
        ws.append(row)
    wb.save(REPORT_PATH)


@pytest.mark.parametrize("iteration", LOAD_ITERATIONS)
@pytest.mark.parametrize("viewport_name,width,height", VIEWPORTS)
@pytest.mark.parametrize("route", ROUTES)
def test_page_load_and_render(driver, route, viewport_name, width, height, iteration):
    driver.set_window_size(width, height)
    url = f"{BASE_URL}{route}"
    elapsed = 0.0
    status = "PASS"
    error_msg = ""

    try:
        start = time.perf_counter()
        driver.get(url)
        WebDriverWait(driver, 10).until(
            lambda d: d.execute_script("return document.readyState") == "complete"
        )
        elapsed = time.perf_counter() - start

        root = driver.find_element(By.ID, "root")
        assert root is not None, f"Missing #root on {url}"
        assert elapsed < 15.0, f"Page load too slow ({elapsed:.2f}s) on {url} [{viewport_name}]"
        assert driver.title.strip() != "", f"Empty document title on {url}"
    except Exception as exc:
        status = "FAIL"
        error_msg = str(exc)
        raise
    finally:
        RESULTS.append([
            route,
            viewport_name,
            width,
            height,
            iteration,
            status,
            round(elapsed, 4),
            error_msg,
            datetime.now(timezone.utc).isoformat(),
        ])
