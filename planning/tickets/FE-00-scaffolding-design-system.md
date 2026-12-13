# FE-00 — Frontend scaffolding & design system
**Side:** Frontend · **Blocked by:** none (can run in parallel with BE-00)

## Slice outcome
`cd frontend && npm run dev` shows the **Resolve-with-0** shell (navy header, role nav bar, dotted-canvas content area, dark footer) with a styled gallery route proving every shared UI primitive, wired to a Vite proxy and a tested axios client skeleton.

## Read before starting
`state.md` · `tickets/README.md` · **MANDATORY — Design Reference Guide:** `docs/specs/04-frontend-design-and-wireframes.md` §4.1 (tokens, typography), §4.2 (UX laws), §4.3.1–4.3.2 (structure, global frame) · Addendum D-02, D-11, D-23, D-24, D-26

## Scope
**In:** Vite+React JS app, `react-router-dom`, `axios`, `lucide-react`, Vitest+RTL, ESLint+Prettier; folder structure per D-11; Google Fonts (Merriweather, Inter) in `index.html`; `styles/tokens.css` (**every** hex/size from §4.1 as CSS variables) + `global.css` (dotted canvas); `components/layout/{InstitutionalHeader,InstitutionalFooter,AppLayout}.jsx` (header takes `user`, `navItems`, `onLogout` props — no auth logic yet); `components/ui/{AccentCard,SegmentedSwitch,CalloutBox,PaginationBar,Button,FormField,StatusText,KpiCard,DataTable,InlineAlert,Modal,Spinner}.jsx`; `utils/formatDate.js` (D-23), `utils/roleHome.js`, `constants/{roles,statuses,nav}.js` (nav per D-26 as data); `api/axiosClient.js` skeleton (baseURL from `VITE_API_BASE_URL`, envelope unwrapping helper, **no** auth yet); `/__gallery` dev-only route; Vite proxy `/api → http://localhost:5000`; `frontend/README.md`, `.env.example`.
**Out:** auth state, real pages.

## Acceptance criteria
- [ ] All tokens from §4.1.1 exist as CSS variables; no raw hex outside `tokens.css` (lint/grep check in a test).
- [ ] Header 64px navy `#163269` with serif title "Resolve-with-0" + subtitle "Grievance Redressal Portal"; nav bar 44px `#0F234A`; footer 3-column `#0B1933`; canvas `#E8EDF3` with 20px radial dot grid.
- [ ] `AccentCard`: white, radius 10px, shadow per spec, 4px top bar (`variant`: `default` blue / `urgent` crimson). `CalloutBox`: `#F4F6F9`, 3px left `#2557D6`. `SegmentedSwitch`: crimson active pill.
- [ ] `Button` primary min **44px × 140px**, variants primary/secondary/danger/success; destructive button spacing utility ≥16px.
- [ ] `DataTable` enforces ≤6 columns (dev warning), `KpiCard` row component enforces ≤4 cards.
- [ ] `StatusText` shows status as high-contrast text (no emoji/decorative pills).
- [ ] Gallery renders every primitive; RTL smoke tests for each; `npm run lint && npm test && npm run build` pass.
- [ ] Fonts: serif for headings, Inter for body/tables/buttons per §4.1.2 table.

## Files touched
All new under `frontend/`.

## Handoff
Registry: list of UI primitives + props; nav data shape; `axiosClient` extension points (token provider, 401 handler) for FE-01.
