# LITTORA POS

A Point of Sale system and connected storefront for baby product retail. Current acceptance evidence, unresolved history, hardware/provider limits and the reviewed upgrade procedure are recorded in [REQUIREMENT-CHECKLIST.md](REQUIREMENT-CHECKLIST.md). A passing build does not establish production readiness.

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)

<!-- ![Dashboard Screenshot](docs/screenshots/dashboard.png) -->

## Features

### Point of Sale
- **Fast billing** with product/variant search, barcode input and an expanded bill workspace
- **Split payments** — cash, card, bank transfer, or store credit
- **Receipt templates** for 58mm, 80mm and A4; physical printer/drawer verification pending
- **Barcode scanner** integration via device camera (html5-qrcode)

### Inventory Management
- **Products & variants** — multiple SKUs per product (size, color, pack)
- **Real-time stock tracking** with low-stock alerts
- **Stock adjustments** with full movement history
- **Image uploads** for product variants

### Purchasing
- **Purchase orders** with supplier management
- **PO workflow** — placed → paid → shipped → received (auto-stocks)
- **Landed cost calculation** with transport charge allocation
- **WhatsApp sharing** for supplier communication
- **Low-stock reorder suggestions**

### Order Management
- **Full order history** with status tracking
- **Refund processing** — partial or full, with optional restocking
- **Refund receipt printing**

### Customer Management
- **Customer database** with phone lookup
- **Loyalty program** — points earning, tier progression (Silver/Gold/Platinum)
- **Store credit** system with ledger tracking
- **Credit repayment** recording

### Analytics Dashboard
- **KPI cards** — daily/weekly/monthly revenue with animated counters
- **Revenue trend** chart with 7D/14D/30D toggle
- **Payment method** breakdown (donut chart)
- **Best sellers** ranking with progress bars
- **Staff performance** comparison
- **Customer insights** — type breakdown, top spenders
- **Low stock alerts** with severity coloring
- **Refund rate** tracking

### UI/UX
- **Dark mode** with system preference detection and manual toggle
- **Responsive layout** — works on desktop, tablet, and mobile
- **Framer Motion** animations — page transitions, staggered lists, modal animations
- **Toast notifications** for user feedback
- **Loading skeletons** with shimmer effect
- **Empty states** with icons and CTAs
- **Inter** font for UI, **JetBrains Mono** for prices/codes

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS v4, Framer Motion, Recharts |
| Backend | Node.js, Express |
| Database | MySQL 8 |
| Auth | JWT with role-based access (owner/cashier) |
| Fonts | Inter, JetBrains Mono (self-hosted via @fontsource) |

## Architecture

```
LITTORA-pos/
├── backend/
│   └── src/
│       ├── models/          # MySQL queries (mysql2/promise)
│       ├── controllers/     # Request handlers
│       ├── routes/          # Express routers
│       ├── middleware/      # Auth (JWT + role gate)
│       └── server.js        # Express app entry
├── frontend/
│   └── src/
│       ├── pages/           # Route-level components
│       ├── components/      # Shared UI (AppHeader, Modal, Skeleton, etc.)
│       ├── context/         # React contexts (Auth, Theme, Toast)
│       └── api/client.js    # Axios instance
└── database/
    ├── schema.sql           # Table definitions
    └── seed_demo_data.sql   # Demo data (67 orders, 25 customers, 18 products)
```

## Getting Started

### Prerequisites

- **Node.js** 18+
- **MySQL** 8.0+

### Existing local review

Work in `C:\Users\User\BABYSTORE-POS`; do not create another project/worktree.
Use the existing ignored isolated MySQL configuration and private login in
`.print-test/client.cnf` and `.print-test/review-login.json`. Never share their values.

```powershell
Set-Location C:\Users\User\BABYSTORE-POS
& .\scripts\restart-print-review.ps1
# In a separate terminal, only if the website is stopped:
$env:LITTORA_REVIEW="1"
npm --prefix website run dev -- --host 127.0.0.1 --port 15223 --strictPort
```

POS/API: http://127.0.0.1:15222. Website: http://127.0.0.1:15223.
The review launcher guards its isolated database and blocks external sockets.
`backend/.env.example` documents supported configuration without credentials;
never replace an existing production environment with this example.

### Dependencies and verification

Use `npm ci` separately in `backend`, `frontend` and `website` for the locked
versions. Builds: `npm --prefix frontend run build` and
`npm --prefix website run build`. Unit tests: `npm --prefix backend test`.
The guarded `scripts/test-release-*.cjs`, `test-shopping-journey.cjs`,
`test-inventory-purchasing.cjs`, `test-delivery-status.cjs` and
`test-collections-cash.cjs` require the existing isolated authenticated review API.
They create named synthetic records; never run them on a VPS or normal/live API.
Set $env:LITTORA_REVIEW_TESTS="1" explicitly before HTTP integration scripts.
The shared guard independently checks MySQL UUID/schema/port/data directory,
authenticates the actual API database identity, rechecks before requests and rejects
redirects. Marked test requests are rejected by normal/production API mode.
The private attestation key stays in ignored .print-test/review-api.key.

Legacy seed/reset/fixture SQL is scratch-only, with a target/identity gate before
its payload. The allowlist is in scripts/local-fixture-safety.cjs. Only the explicit
scripts/run-local-fixture.cjs tool with LITTORA_ALLOW_LOCAL_FIXTURES=ISOLATED-LOCAL-ONLY
and an existing littora_fixture_<id> database on the isolated server is allowed.
It refuses the accepted review DB and live targets. Never use mysql --force or
run legacy sync/seed/reset scripts during deployment. Review startup no longer
imports fixtures. Legacy schema definitions and SQL payloads remain preserved.

start-dev.ps1 reads private backend environment configuration; it contains no DB
credential. Treat the removed committed credential as exposed: the owner must
rotate it wherever still used, including production if reused. Git history was
not rewritten and production credentials were not inspected or rotated.

### Existing database upgrade

Do not import `schema.sql`, seed demo data or blindly run `backend/src/migrate.js`
over an existing database without migration history. Follow the reviewed
procedure and release gates in `REQUIREMENT-CHECKLIST.md` and
`database/reviewed-upgrade/`. Schema reconstruction is not a production-data
backup/restore rehearsal. Original historical costs, payments and opening balances
require evidence. Production actions, Git publication and deployment are manual.

## Three-System Vision

LITTORA POS is the first of three interconnected systems sharing one MySQL database:

1. **POS System** (this repo) — In-store sales, inventory, and customer management
2. **AI Chatbot** — Customer-facing product discovery and order placement
3. **E-commerce Website** — Online storefront with real-time stock from POS

## License

MIT

---

Built with care as a portfolio project.
