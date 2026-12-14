# Resolve-with-0 — Frontend

Vite + React 18 single-page app for the Resolve-with-0 Grievance Redressal Portal.
It talks to the Express API in `../backend` over `/api/v1`, renders one role-aware
shell for every authenticated page, and keeps all business rules (who may do
what) driven by the server's `actions` block.

## Requirements

- Node.js 20+ (developed on Node 22) and npm 9+
- The backend running on <http://localhost:5000> for live data
  (`cd ../backend && npm run dev`)

## Run

```bash
npm install
cp .env.example .env   # optional locally; defaults to /api/v1
npm run dev            # http://localhost:5173
```

The dev server proxies `/api` to `http://localhost:5000`, so the browser calls
same-origin `/api/v1/...`. In development only, `/__gallery` shows every shared
UI primitive; the route is not registered in production builds.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | REST base path consumed by `src/api/axiosClient.js` |

No secrets live in the frontend: the access token is kept in `sessionStorage`
and sent as a Bearer header by the axios client.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server with the `/api` proxy |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Vitest + React Testing Library (single run) |
| `npm run test:watch` | Vitest watch mode |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run format` | Prettier write |
| `npm run format:check` | Prettier check |

## Testing

Tests run in jsdom via Vitest. There is no real-browser runner in this
prototype, so the FE-12 acceptance walkthrough combines these suites with the
backend E2E checklist; see [`../docs/ACCEPTANCE_REPORT.md`](../docs/ACCEPTANCE_REPORT.md).

Coverage highlights:

- route guards and session persistence (`protectedRoute`, `sessionPersistence`)
- role-adaptive pages (`complainantDashboard`, `committeeDashboard`,
  `grievanceDetailPage`, `conversationThread`, `complainantActions`,
  `committeeActions`, `attachmentsUi`)
- admin workspace and panels (`adminWorkspace`, `adminUsersPanel`,
  `adminCategoriesPanel`, `adminAuditLogsPanel`, `adminOverviewPanel`)
- cross-cutting design rules (`designRules`) and modal focus management
  (`modalFocusTrap`)

## Folder map

```text
frontend/
├── index.html                 # Google Fonts + root mount
├── vite.config.js             # dev proxy + Vitest (jsdom, CSS enabled)
├── src/
│   ├── App.jsx                # every route (D-26), guards and gallery
│   ├── main.jsx               # AuthProvider + BrowserRouter bootstrap
│   ├── api/
│   │   ├── axiosClient.js     # the only file importing axios
│   │   ├── auth.api.js
│   │   ├── tickets.api.js
│   │   ├── catalog.api.js
│   │   └── admin.api.js
│   ├── context/AuthContext.jsx# session (sessionStorage), login/logout/profile
│   ├── constants/             # roles, statuses, nav (D-26), audit actions
│   ├── hooks/                 # usePaginatedQuery, useTicket
│   ├── utils/                 # formatDate (IST), roleHome, classNames,
│   │                          # passwordPolicy, downloadBlob
│   ├── components/
│   │   ├── layout/            # InstitutionalHeader/Footer, AppLayout,
│   │   │                      # AuthLayout, ProtectedRoute
│   │   ├── ui/                # shared primitives (props only, no API calls)
│   │   └── ticket/            # detail cards, timeline, conversation,
│   │                          # attachments, complainant/ and committee/
│   │                          # action panels
│   ├── pages/
│   │   ├── auth/              # LoginPage, ChangePasswordPage
│   │   ├── complainant/       # ComplainantDashboard, NewGrievancePage
│   │   ├── committee/         # CommitteeDashboard (/committee + /assigned)
│   │   ├── shared/            # GrievanceDetailPage (65/35 workspace + slots)
│   │   ├── profile/           # ProfilePage
│   │   ├── admin/             # AdminWorkspace + panels/ (users, categories,
│   │   │                      # audit logs, overview) + dialogs
│   │   └── dev/               # GalleryPage (/__gallery, dev only)
│   ├── styles/                # tokens.css (the only hex colours) + global.css
│   └── tests/                 # Vitest/RTL suites
└── dist/                      # production build output (gitignored)
```

## Design-system rules

The mandatory reference is the Design Reference Guide in the planning pack
(`planning/docs/specs/04-frontend-design-and-wireframes.md`).

- All colours, type sizes, spacing and measurements come from
  `src/styles/tokens.css`; no raw hex values outside that file (guarded by a test).
- Headings use Merriweather (serif); body, tables, inputs and buttons use Inter.
- Navigation is capped at four links per role (D-26).
- KPI rows cap at four cards; data tables cap at six columns (both warn in dev).
- Primary buttons are at least 44px × 140px. Add `destructive-spacing` to a
  destructive button that follows a primary action (16px separation).
- Every page has at most one subtitle under its serif title.
- `:focus-visible` uses a 2px royal outline; modals trap focus, close on Escape
  and restore focus to the trigger.
- Status is plain high-contrast text, never an emoji badge/pill.
- UI primitives never re-implement the FSM: allowed actions come from the
  backend `actions` block.

## Axios extension points

`src/api/axiosClient.js` exports:

- `setTokenProvider(fn)` — return the current access token (or `null`).
- `setUnauthorizedHandler(fn)` — invoked on any 401 except a rejected login
  (`AUTH_INVALID_CREDENTIALS` on `/auth/login`) (logout/redirect).
- `setPasswordChangeRequiredHandler(fn)` — invoked on
  `403 AUTH_PASSWORD_CHANGE_REQUIRED` (redirect to `/change-password`).
- `isLoginRequest(config)` — true when a failed request is the login call.
- `unwrapData(response)` / `unwrapList(response)` — unwrap the standard envelope.
- `getApiError(error)` — normalise failures to `{ code, message, details }`.

Pages must never import `axios` directly; add resource wrappers under `src/api/`
that use this client.
