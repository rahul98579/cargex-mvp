# CARGEX MVP: Disposable Intelligent Cargo Tracking Label

Working demo of the CARGEX platform for BEACON (ref. BEA-CGX-001 v2.0).
Local mode uses Node.js 18+ with no dependencies. Vercel deployment uses PostgreSQL (`pg`).

```bash
npm start          # → http://localhost:3000
npm run reset      # regenerate fresh demo data, then start
```

Demo logins (password `demo1234`):

| Email | Role |
|---|---|
| `ops@northwind.demo` | Customer operator (Northwind Freight) |
| `priya@northwind.demo` | Customer admin (Northwind Freight) |
| `viewer@northwind.demo` | Read-only customer user |
| `dana@atlas.demo` | Admin of a second customer (tenant-isolation demo) |
| `admin@beacon.demo` | BEACON platform admin |

## What the MVP covers (mapped to the proposal)

| Proposal requirement | Where in the demo |
|---|---|
| QR/barcode activation and shipment association (§3.1, §4) | **Activate label**: camera scan, photo upload or typed code. Each QR encodes an activation URL, so any phone camera opens it. |
| Automatic GPS/cellular tracking, no repeated scans | Simulated labels report on their own; real devices post to `POST /api/v1/telemetry` |
| Fresh vs last-known position, timestamp, accuracy (§3.2) | Status badges (Live / Last known / No signal), ±accuracy, GNSS vs cell source |
| Offline buffering and delayed upload (§3.2) | Ships at sea and road dead zones buffer fixes, then upload them on reconnection. The timeline marks them "Buffered +Xh". |
| Fixed vs adaptive vs event reporting, battery-life trade-off (§3.2) | **Battery planner** (fixed 1 h / 3 h / adaptive / high frequency against the 90-day target) and a per-label reporting profile |
| Map view and chronological history | Shipment detail: planned lane, fix history, position timeline, CSV export |
| Configurable alerts: activation, movement, low battery, no report, inactivity, arrival | **Alerts** and **Alert rules** (thresholds plus email toggles and a test-email preview). Alert and test-email records appear in the BEACON *Notification log*; delivery is simulated and no email is sent. |
| Multi-customer isolation and roles | Every query is scoped to the organisation. Roles: viewer, operator, admin, platform admin. |
| Device inventory and lifecycle | BEACON **Label inventory**: production batches, allocation to customers, retire, print QR sheets. Labels are single-use: a completed label cannot be reactivated. |
| Subscription + separately purchased labels (§5) | **Subscription**: plan limits are enforced on activation and user creation, with volume pricing tiers and label orders that BEACON fulfils |
| Data export and audit (§4, §12) | **Audit log** plus a full organisation JSON export |
| Commercial neutrality (§12) | The BEACON console shows label telemetry only, never customer shipment references or cargo |

## 10-minute demo script

1. **Before the meeting**, sign in as `admin@beacon.demo` and click **Reset demo data** so the journeys are fresh.
2. Sign in as `ops@northwind.demo`. The **Dashboard** shows 5 active shipments by sea, road and air.
3. Open **NWF-24001** (Shanghai → Rotterdam). It is out of coverage in the Indian Ocean, so the page shows **"No signal"** and the **last known position** with its timestamp. Its buffered fixes are visible in the history.
4. Open **NWF-24004** (Frankfurt → JFK). The label is in flight mode, so it is silent while airborne. Within about 2 minutes it lands, reports, and a *Reporting restored* alert appears live.
5. **Labels** → click **QR** on a label, or go to **Activate label** → scan or type the code → choose a demo journey → **Activate**. Tracking starts immediately.
6. **Device simulator** → **Cut coverage** on a label, wait, then **Restore coverage**. The buffered positions upload together.
7. **Battery planner**: adaptive reporting meets 90 days, fixed hourly reporting doesn't with a 650 mAh cell. Inputs are editable live.
8. Sign in as `dana@atlas.demo` to show that a different customer sees none of Northwind's data.
9. Sign in as `admin@beacon.demo` to show inventory, allocation, orders, the customers list and the demo clock speed.

## Demo clock

Simulated journeys run on an accelerated clock (default **120×**: 1 minute = 2 hours of journey).
Alert time thresholds scale with it. Change the speed or pause it from the BEACON *Overview* page.
On Vercel's serverless runtime, simulation advances when API requests arrive and live screens poll for updates; it does not run as a permanent background process.

## Vercel deployment

1. Push this project to a Git provider and import it into Vercel.
2. Create a PostgreSQL database through the Vercel Marketplace (Neon Free is sufficient for a small demo).
3. Add the provider's pooled connection string as the `DATABASE_URL` environment variable in Vercel, then redeploy.
4. The first API request initializes a fresh demo dataset in PostgreSQL. Demo accounts use the credentials listed above.

The serverless API stores the demo state as one PostgreSQL JSON document and serializes requests. This is suitable for a low-traffic demonstration, not production-scale multi-tenant operations. Vercel Hobby and Neon Free have usage limits and may pause or throttle workloads when quotas are reached. The public demo credentials are not suitable for confidential customer data.

## Real device / OEM tracker integration

```
POST /api/v1/telemetry
Authorization: Device <LABEL_ID>:<device secret>
{"fixes":[{"ts":<epoch ms>,"lat":..,"lng":..,"acc":<m>,"src":"gps|cell","bat":<%>,"temp":<°C>,"mv":true,"buffered":false}]}
→ {"accepted":1,"buffered":0,"config":{"profile":"adaptive","movingIntervalMin":60,"stationaryIntervalMin":360}}
```

Try it: activate a label with **Demo journey: None**, copy the ID and secret from **Device simulator**, then run
`node tools/device-emulator.js <LABEL_ID> <SECRET>`.

## Structure

```
server.js            HTTP server, REST API, SSE live stream, auth & role checks
lib/core.js          telemetry ingestion, alert engine, audit, tenant-scoped views
lib/sim.js           journey simulator (coverage, buffering, flight mode, battery drain)
lib/seed.js          demo data generator
lib/lanes.js         trade lanes (sea / road / air waypoints, coastal coverage)
lib/profiles.js      reporting profiles + battery model
lib/plans.js         subscription plans and label price tiers (placeholder figures)
public/              single-page web app (vanilla JS, Leaflet maps)
tools/               standalone device emulator
data/db.json         demo database (auto-created; delete to regenerate)
```

## MVP limitations (by design for a demo)

- Label telemetry is simulated; no physical hardware is connected yet (Phase 3).
- JSON-file storage; production would use PostgreSQL/PostGIS plus a time-series store.
- Emails are logged, not sent. There is no payment gateway; prices and plans are placeholders in `lib/plans.js`.
- Map tiles and the QR libraries load from public CDNs, so an internet connection is needed.
- Phone camera scanning needs HTTPS when the app is opened from another device; on localhost it works directly.
