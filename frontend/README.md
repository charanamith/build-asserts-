# BuildAsset — Frontend

React + Vite console for **PS048 – On-Demand Construction Equipment Rental &
Asset Dispatch System**.

It talks to the Spring Boot microservices through the two Spring Cloud
Gateways. When the backend is not running it falls back to a complete
in-browser demo dataset, so the UI is always demonstrable.

---

## 1. Quick start

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** and sign in with any demo account:

| Username | Password | Role | Can do |
|---|---|---|---|
| `admin` | `admin123` | ADMIN | Everything, including delete |
| `contractor` | `contractor123` | CONTRACTOR | Book rentals, read fleet |
| `staff` | `staff123` | STAFF | Manage equipment & dispatch |

### Other commands

```bash
npm run build      # production bundle -> dist/
npm run preview    # serve dist/ on http://localhost:4173
npm run test       # E2E smoke test against the dev server
npm run test:prod  # E2E smoke test against the preview server
```

---

## 2. Mock mode vs live mode

Everything is controlled by **one variable** in `.env`:

```bash
cp .env.example .env
```

| `VITE_API_MODE` | Behaviour |
|---|---|
| `mock` *(default)* | Data lives in the browser (localStorage). No backend needed. |
| `live` | Requests go to the real gateways with a `Bearer` JWT. |

Both modes expose **identical methods and identical errors**, so no component
code changes when you switch.

### Gateway mapping

| Flag | Default | Routes |
|---|---|---|
| `VITE_GATEWAY_1_URL` | `http://localhost:9000` | auth-service, contractor-service, equipment-service |
| `VITE_GATEWAY_2_URL` | `http://localhost:9001` | rental-service, dispatch-service |

> When you switch to `live`, the gateways must allow CORS from
> `http://localhost:5173` (add a `CorsConfigurationSource` bean in each
> gateway). The mock mode needs no CORS at all.

---

## 3. Project structure

```
frontend/
├── index.html
├── vite.config.js
├── package.json
├── .env.example            # copy to .env
├── scripts/
│   └── smoke.mjs            # headless-Chrome E2E smoke test
└── src/
    ├── main.jsx             # React entry point
    ├── App.jsx              # routes + auth guard
    ├── styles.css           # design system
    ├── config.js            # API mode + gateway URLs
    ├── constants.js         # enums (status, roles, types)
    ├── utils.js             # cost/date/badge helpers
    ├── api/
    │   ├── index.js         # ONE facade the UI calls
    │   ├── mockApi.js       # in-browser CRUD + business rules
    │   ├── mockData.js      # seed dataset
    │   ├── client.js        # HTTP client for live mode
    │   └── errors.js        # shared ApiError
    ├── context/
    │   ├── AuthContext.jsx  # login, JWT, role checks
    │   └── ToastContext.jsx # notifications
    ├── components/
    │   ├── Layout.jsx       # sidebar + topbar shell
    │   ├── Modal.jsx        # Modal + ConfirmDialog
    │   └── ui.jsx           # Badge, StatCard, Field, tables...
    └── pages/
        ├── Login.jsx
        ├── Dashboard.jsx
        ├── Contractors.jsx
        ├── Equipment.jsx
        ├── Rentals.jsx
        └── Dispatch.jsx
```

---

## 4. Business rules implemented in the UI

These mirror what the microservices (`contractor-service`, `equipment-service`, `rental-service`, `dispatch-service`) enforce server-side:

- **Rental duration** counts both the start and end date
  (`2026-03-01 → 2026-03-05` = 5 days).
- **Total Cost = Daily Price × Rental Days**, shown live as you pick dates.
- **Overlapping bookings** for the same equipment are rejected → `409`.
- Equipment under `MAINTENANCE` cannot be booked.
- Only `ACTIVE` contractors can book.
- **Dispatch workflow** is strictly ordered:
  `PENDING → APPROVED → IN_TRANSIT → DELIVERED → RETURNED`
  (plus `CANCELLED` before delivery). Any other jump returns `409`.
- Returning equipment flips it back to `AVAILABLE` and completes the rental.
- Role gating: delete = ADMIN, create/edit = ADMIN or STAFF, read = everyone.

---

## 5. Testing

The smoke test drives the **real app in headless Chrome** (system Google
Chrome) and asserts 22 behaviours, including:

- login page renders, 3 demo accounts
- wrong password → `401` message surfaced
- successful login → JWT stored in `localStorage`
- every route renders its heading
- equipment list loads (12 seed rows)
- **create contractor** → row count increases (`201`)
- **empty form** → inline validation errors (`400`)
- **cost calculator** → 6 days × ₹7,400 = ₹44,400
- **overlapping booking** → blocked with `409`
- **dispatch status** advances → `200` toast

```bash
npm run dev          # terminal 1
npm run test         # terminal 2
```

Expected output ends with:

```
22/22 checks passed
```

Requires Google Chrome at `/Applications/Google Chrome.app` (override with
`CHROME_PATH`).

---

## 6. UI notes

- **Construction theme:** charcoal sidebar, amber accent, light content area.
- **Responsive:** the sidebar collapses below 820px (desktop app is the demo
  target; the E2E test runs at 1440px so the sidebar stays visible).
- **State:** mock data persists in `localStorage`, so edits survive a refresh.
  Use **Reset demo data** in the sidebar to restore the seed set.
