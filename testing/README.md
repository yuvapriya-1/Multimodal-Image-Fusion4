# FusionScan Frontend Selenium Load & Page Tests

Contains **1,008** parametrized Selenium test cases (`14 routes × 3 viewports × 24 load iterations`) covering every frontend route on desktop, tablet, and mobile viewports.

## Setup & Run

1. Start the frontend dev server in `frontend/`:
   ```powershell
   npm run dev
   ```
2. Install test dependencies and run `pytest` from `testing/`:
   ```powershell
   pip install -r requirements.txt
   pytest -v
   ```
   *(Optionally set `$env:FRONTEND_URL="http://localhost:5173"` to target a different URL.)*
