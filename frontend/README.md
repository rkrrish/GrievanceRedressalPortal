# Resolve-with-0 — Frontend

React + Vite single-page app for the Resolve-with-0 Grievance Redressal Portal.
FE-00 provides the institutional shell, design-system primitives, and the API
client skeleton; FE-01 adds the auth session, route guards and profile page.

## Requirements

- Node 20+ (developed on Node 22)
- npm 9+

## Getting started

```bash
cp .env.example .env
npm install
npm run dev
```

Open <http://localhost:5173>. In development only, `/__gallery` renders the
design-system gallery. The gallery route is not registered in production builds.

The dev server proxies `/api` to `http://localhost:5000`, so the frontend calls
`/api/v1/...` and the Express backend owns `/api/v1`.

## Scripts

| Command                | Purpose                                     |
| ---------------------- | ------------------------------------------- |
| `npm run dev`          | Vite dev server with `/api` proxy           |
| `npm run build`        | Production build into `dist/`               |
| `npm run preview`      | Preview the production build                |
| `npm test`             | Vitest + React Testing Library (single run) |
| `npm run test:watch`   | Vitest watch mode                           |
| `npm run lint`         | ESLint (zero warnings allowed)              |
| `npm run format`       | Prettier write                              |
| `npm run format:check` | Prettier check                              |

## Directory summary

```text
src/
├── api/axiosClient.js       # only file importing axios; token/401 extension points
├── api/auth.api.js          # login/change-password/logout/me/profile wrappers
├── context/AuthContext.jsx  # session (sessionStorage), login/logout/profile
├── components/layout/       # InstitutionalHeader, InstitutionalFooter, AppLayout,
│                            # AuthLayout, ProtectedRoute
├── components/ui/           # shared primitives (props only, no API calls)
├── constants/               # roles, statuses, nav data (D-26), role homes
├── pages/{auth,profile}/    # LoginPage, ChangePasswordPage, ProfilePage
├── pages/dev/GalleryPage.jsx
├── styles/                  # tokens.css + global.css (dotted canvas)
├── tests/                   # Vitest/RTL suites
└── utils/                   # formatDate (IST), roleHome, classNames, passwordPolicy
```

## Design-system rules

- All colours, type sizes, spacing and measurements come from
  `src/styles/tokens.css`; no raw hex values outside that file (guarded by a test).
- Headings use Merriweather (serif); body, tables, inputs and buttons use Inter.
- Primary buttons are at least 44px × 140px. Add `destructive-spacing` to a
  destructive button that follows a primary action (16px separation).
- Data tables cap at 6 columns and KPI rows at 4 cards; both emit a development
  warning when exceeded.
- Status is plain high-contrast text, never an emoji badge/pill.
- Business rules (allowed actions) will come from the backend `actions` block;
  UI primitives never re-implement the FSM.

## Axios extension points

`src/api/axiosClient.js` exports:

- `setTokenProvider(fn)` — return the current access token (or `null`).
- `setUnauthorizedHandler(fn)` — invoked on any 401 response except a rejected login (`AUTH_INVALID_CREDENTIALS` on `/auth/login`) (logout/redirect).
- `setPasswordChangeRequiredHandler(fn)` — invoked on `403 AUTH_PASSWORD_CHANGE_REQUIRED` (redirect to `/change-password`).
- `isLoginRequest(config)` — true when a failed request is the login call.
- `unwrapData(response)` / `unwrapList(response)` — unwrap the standard envelope.
- `getApiError(error)` — normalise failures to `{ code, message, details }`.

Pages must never import `axios` directly; add resource wrappers under `src/api/`
that use this client.
