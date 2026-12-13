# 4. Frontend Architecture & UI/UX Design Specification
## Resolve-with-0 — Grievance Redressal Portal (React.js SPA)

---

## 4.1 Visual Design System (Inspired by Reference Layout)

The interface adopts an authoritative institutional portal aesthetic with high-contrast navy headers, clean white elevated cards, top-accented card borders, and a subtle dotted canvas background.

### 4.1.1 Color Palette

| Token Name | Hex Value | Visual Usage |
| :--- | :--- | :--- |
| `--color-navy-primary` | `#163269` | Top institutional header bar, active left-panel sidebar, primary serif headings. |
| `--color-navy-dark` | `#0F234A` | Secondary navigation bar, dark footer background, hover states. |
| `--color-navy-active` | `#1E438A` | Active tab/sidebar highlight block (see reference split-panel layout). |
| `--color-crimson-accent` | `#D92B2B` | Active segmented toggle pill (`Students` / `Faculty`), footer section headings, urgent/ragging top card bar, primary action links (`Read Full Story >` style). |
| `--color-royal-accent` | `#2557D6` | Default top card accent bar (4px height), soft icon badge tint (`#EBF2FF`), primary CTA buttons. |
| `--color-canvas-bg` | `#E8EDF3` | Main page background paired with a subtle radial dot grid (`radial-gradient(#CBD5E1 1px, transparent 1px)` at `20px` spacing). |
| `--color-surface-card` | `#FFFFFF` | Elevated content cards, forms, and tables (`border-radius: 10px`, `box-shadow: 0 4px 16px rgba(15, 35, 74, 0.06)`). |
| `--color-surface-callout`| `#F4F6F9` | Left-bordered (`3px solid #2557D6`) callout box inside cards (used for committee notes & resolution summaries). |
| `--color-text-primary` | `#1E293B` | Primary body copy and table rows. |
| `--color-text-muted` | `#64748B` | Minimal subtitles, timestamps, and metadata. |

### 4.1.2 Typography & Sizing Scale

To mirror the classic academic authority of the reference screenshots, headings use a crisp **Serif** typeface (`Merriweather` or `Georgia`), while UI controls, tables, and body text use a clean **Sans-Serif** typeface (`Inter` or `system-ui`).

| Element | Font Family | Size / Weight | Line Height | Color |
| :--- | :--- | :--- | :--- | :--- |
| **Portal Title (Header)** | `Merriweather`, serif | `22px` (`1.375rem`) / `700` | `1.2` | `#FFFFFF` |
| **Page Section Title** | `Merriweather`, serif | `32px` (`2.0rem`) / `700` | `1.25` | `#163269` |
| **Card Title** | `Merriweather`, serif | `18px` (`1.125rem`) / `700` | `1.35` | `#0F172A` |
| **Section Subtitle (Max 1 line)**| `Inter`, sans-serif | `14px` (`0.875rem`) / `400` | `1.5` | `#64748B` |
| **Body & Table Text** | `Inter`, sans-serif | `14px` (`0.875rem`) / `400` | `1.6` | `#1E293B` |
| **Button & Segmented Pill** | `Inter`, sans-serif | `14px` (`0.875rem`) / `600` | `1.0` | `#FFFFFF` / `#1E293B` |
| **Input Field Text** | `Inter`, sans-serif | `15px` (`0.9375rem`) / `400` | `1.5` | `#0F172A` |

---

## 4.2 UX & Cognitive Ergonomics Principles

1. **Miller's Law ($7 \pm 2$ Items):**
   * Top navigation bar is strictly capped at **4 to 5 links** depending on role.
   * Dashboard summary KPI cards are capped at **4 cards** in a single horizontal row.
   * Ticket list tables display at most **6 columns** (`Ticket ID`, `Subject`, `Category`, `Status`, `Updated`, `Action`).
2. **Fitts's Law (Target Size & Proximity):**
   * Primary action buttons (`Submit Grievance`, `Post Reply`, `Resolve Grievance`, `Create User`) have a minimum hit area of **`44px` height $\times$ `140px` width** and are positioned predictably at the top-right of page headers or bottom-right of forms.
   * Destructive or critical state buttons (`Deactivate User`, `Reopen Grievance`) are separated by at least `16px` from primary actions to prevent accidental clicks.
3. **Minimal Subtitles & Zero Decorative Tag Clutter:**
   * Every page has **at most one concise subtitle** (under 10 words) directly beneath the serif page title.
   * Decorative badges, emoji callouts, and redundant status tags are omitted; status is communicated through clean, high-contrast text indicators and the 4px top accent border on cards.
4. **Progressive Disclosure:**
   * Complex controls (such as status transitions, committee reassignment, and resolution forms) are revealed only when applicable to the current ticket state and user role.

---

## 4.3 React.js Frontend Architecture

### 4.3.1 Directory Structure
```text
frontend/
├── src/
│   ├── api/
│   │   ├── axiosClient.js        # Base URL (/api/v1), Bearer token injection, 401 redirect
│   │   ├── auth.api.js
│   │   ├── tickets.api.js
│   │   └── admin.api.js
│   ├── context/
│   │   └── AuthContext.jsx       # Stores user, token, role, mustChangePassword state
│   ├── components/
│   │   ├── layout/
│   │   │   ├── InstitutionalHeader.jsx  # Resolve-with-0 Navy Top Banner + Role Nav Bar
│   │   │   ├── InstitutionalFooter.jsx  # Dark Navy 3-Column Footer
│   │   │   └── ProtectedRoute.jsx       # Role & mustChangePassword route guard
│   │   └── ui/
│   │       ├── AccentCard.jsx           # White card with 4px blue/red top accent line
│   │       ├── SegmentedSwitch.jsx      # Reference pill switch (e.g., Open | Resolved)
│   │       ├── CalloutBox.jsx           # Left-bordered #F4F6F9 note/resolution box
│   │       └── PaginationBar.jsx
│   ├── pages/
│   │   ├── auth/
│   │   │   ├── LoginPage.jsx
│   │   │   └── ChangePasswordPage.jsx
│   │   ├── complainant/
│   │   │   ├── ComplainantDashboard.jsx # STUDENT & FACULTY_STAFF
│   │   │   └── NewGrievancePage.jsx
│   │   ├── committee/
│   │   │   └── CommitteeDashboard.jsx   # COMMITTEE_STUDENT & COMMITTEE_FACULTY
│   │   ├── shared/
│   │   │   └── GrievanceDetailPage.jsx  # Role-adaptive ticket view & thread
│   │   └── admin/
│   │       ├── AdminDashboard.jsx       # Split-panel layout (Users | Categories | Audit)
│   │       └── AuditLogsPage.jsx
│   └── App.jsx
```

### 4.3.2 Global Frame (Consistent Across All Authenticated Pages)

```text
+-----------------------------------------------------------------------------------+
| [Logo Icon]  Resolve-with-0                                      [User Name] [Logout]|  <- #163269 (64px)
|              Grievance Redressal Portal                                           |
+-----------------------------------------------------------------------------------+
|  Dashboard    |    My Grievances    |    Submit Grievance    |    Profile         |  <- #0F234A (44px)
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                          [ PAGE CONTENT ON #E8EDF3 CANVAS ]                       |
|                                                                                   |
+-----------------------------------------------------------------------------------+
|  Portal Guidelines          |  Contact Support            |  System Info          |  <- #0B1933 Footer
|  - Grievance Policy         |  support@resolve-with-0.edu    |  Resolve-with-0 Portal   |
|  - Committee Charter        |  Helpdesk Ext: 100          |  v1.0 Prototype        |
+-----------------------------------------------------------------------------------+
```

* **Role-Specific Navigation Items (Max 4 items per role):**
  * `STUDENT` & `FACULTY_STAFF`: `Dashboard` | `New Grievance` | `Profile`
  * `COMMITTEE_STUDENT` & `COMMITTEE_FACULTY`: `Committee Queue` | `Assigned to Me` | `Profile`
  * `ADMIN`: `Overview` | `User Management` | `Categories` | `Audit Logs`

---

## 4.4 Page Wireframes & Button Placement by Role

### Page 1: Login & Forced Password Change (`/login` & `/change-password`)
*Single-card centered layout on the dotted canvas with top navy institutional banner.*

```text
+-----------------------------------------------------------------------------------+
| [Logo]  Resolve-with-0                                                               |
|         Grievance Redressal Portal                                                |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                     +---------------------------------------+                     |
|                     |=======================================| <- 4px #2557D6 Bar  |
|                     |  Sign In                              | <- Serif 28px Navy  |
|                     |  Enter your institutional credentials | <- 1-line subtitle  |
|                     |                                       |                     |
|                     |  Email Address                        |                     |
|                     |  [                                  ] | <- 44px height      |
|                     |                                       |                     |
|                     |  Password                             |                     |
|                     |  [                                  ] | <- 44px height      |
|                     |                                       |                     |
|                     |  [ Inline Error Alert Box (if 401)  ] |                     |
|                     |                                       |                     |
|                     |  [         Sign In  (44px)          ] | <- #163269 Full-W   |
|                     +---------------------------------------+                     |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```
* **Behavior:** If `user.mustChangePassword === true`, the router immediately redirects to `/change-password` (same card structure with `Current Password`, `New Password`, `Confirm Password`, and `Update Password` button) and disables top navigation links until completed.

---

### Page 2: Complainant Dashboard (`STUDENT` & `FACULTY_STAFF` — `/dashboard`)
*Uses the reference segmented pill toggle (`Active` | `Resolved / Closed`) and clean card/table hierarchy.*

```text
+-----------------------------------------------------------------------------------+
|  My Grievances                                    [ + Submit New Grievance ]      | <- Top-right CTA (44px)
|  Track and manage your submitted complaints.                                      |
|                                                                                   |
|  +-----------------+   +-----------------+   +-----------------+   +------------+ |
|  | Total Submitted |   | Open / In Review|   | Awaiting Reply  |   | Resolved   | | <- 4 KPI Cards
|  |       04        |   |       02        |   |       01        |   |     01     | |    (Top blue bar)
|  +-----------------+   +-----------------+   +-----------------+   +------------+ |
|                                                                                   |
|  Submitted Records                                   [ Active  |  Resolved ]      | <- Segmented Toggle
|  +-----------------------------------------------------------------------------+  |
|  | Ticket ID       | Subject                  | Category      | Status  | View |  |
|  |-----------------|--------------------------|---------------|---------|------|  |
|  | GRV-2026-00014  | Lab attendance mismatch  | Academic/Exam | OPEN    |  >   |  |
|  | GRV-2026-00009  | Caution deposit delay    | Accounts      | WAITING |  >   |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```
* **Button Placement:**
  * `+ Submit New Grievance`: Primary `#2557D6` button (`44px` height) at top-right of the header row.
  * `Active | Resolved` pill switch: Right-aligned above the table (red `#D92B2B` active pill, matching image 2).
  * Row click / `>` link: Opens `/tickets/:ticketId`.

---

### Page 3: Submit New Grievance (`/tickets/new`)
*Focused single-column form card (`max-width: 760px`) to minimize cognitive load.*

```text
+-----------------------------------------------------------------------------------+
|  Submit a Grievance                                                               |
|  Select the appropriate committee category and describe your issue clearly.       |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |=============================================================================|  |
|  |  Category *                             Priority                            |  |
|  |  [ Select: Academic/Exam, General... ]  [ Medium (Default)              v ] |  |
|  |                                                                             |  |
|  |  Subject *                                                                  |  |
|  |  [ Brief summary of your grievance (10 - 150 chars)                       ] |  |
|  |                                                                             |  |
|  |  Description *                                                              |  |
|  |  [ Detailed explanation of the issue (20 - 5000 chars)...                 ] |  |
|  |  [                                                                        ] |  |
|  |                                                                             |  |
|  |  Supporting Attachments (Optional - Max 3 files, PDF/JPG/PNG, 5MB each)     |  |
|  |  [ Choose Files ]  selected_document.pdf                                    |  |
|  |                                                                             |  |
|  |                                        [ Cancel ]   [ Submit Grievance ]    |  | <- Bottom-right CTAs
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

### Page 4: Committee Dashboard (`COMMITTEE_STUDENT` & `COMMITTEE_FACULTY` — `/committee`)
*Displays grievances scoped strictly to the member's assigned committee(s).*

```text
+-----------------------------------------------------------------------------------+
|  Committee Redressal Queue — Academic & Examination                               |
|  Review, investigate, and resolve assigned grievances.                            |
|                                                                                   |
|  +-----------------+   +-----------------+   +-----------------+   +------------+ |
|  | Unassigned      |   | In Progress     |   | Waiting on User |   | Resolved   | |
|  |       03        |   |       05        |   |       02        |   |     18     | |
|  +-----------------+   +-----------------+   +-----------------+   +------------+ |
|                                                                                   |
|  Filter: [ All Statuses v ]  [ All Priorities v ]       [ All Cases | My Cases ]  |
|  +-----------------------------------------------------------------------------+  |
|  | Ticket ID      | Subject             | Complainant        | Priority | Status| |
|  |----------------|---------------------|--------------------|----------|-------| |
|  | GRV-2026-00014 | Exam paper recheck  | Aarav S. (Student) | HIGH     | OPEN  | |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```
* **Privacy Enforcement in UI:** For `COMMITTEE_STUDENT`, the `Complainant` column renders only `name` and `designation` (as returned by the backend DTO).

---

### Page 5: Grievance Detail & Resolution Workspace (`/tickets/:ticketId`)
*Two-column split layout (`65%` main conversation/details on left, `35%` structured action panel on right).*

```text
+-----------------------------------------------------------------------------------+
|  < Back to List     GRV-2026-00014: Exam paper recheck                            |
|                                                                                   |
|  +------------------------------------------+  +-------------------------------+  |
|  |==========================================|  | Case Metadata & Actions       |  |
|  | Category: Academic/Exam | Status: OPEN   |  |-------------------------------|  |
|  | Complainant: Aarav S. (Student)          |  | Current Status:   IN_PROGRESS |  |
|  |                                          |  | Priority:         HIGH        |  |
|  | Description:                             |  | Assigned To:      Prof. Rao   |  |
|  | Detailed complaint text goes here...     |  |                               |  |
|  |                                          |  | [ Faculty Committee Controls ]|  |
|  | Attachments:                             |  | Assign To: [ Select Member v] |  |
|  | [Download: marksheet_copy.pdf]           |  | [ Assign ]                    |  |
|  |                                          |  |                               |  |
|  | [ CalloutBox: Official Resolution ]      |  | Change Status:                |  |
|  | (Shown once status === RESOLVED)         |  | [ Waiting for Info ]          |  |
|  +------------------------------------------+  | [ Resolve Grievance ] (Green) |  |
|                                                +-------------------------------+  |
|  Communication & Internal Notes                                                   |
|  +------------------------------------------+  +-------------------------------+  |
|  | [Public Reply] Prof. Rao (10:30 AM)      |  | Activity Timeline             |  |
|  | Please upload your semester hall ticket. |  | - Created (Dec 13, 09:00 AM)  |  |
|  |                                          |  | - Assigned to Prof. Rao       |  |
|  | +--------------------------------------+ |  | - Moved to IN_PROGRESS        |  |
|  | | [Internal Note - Committee Only]     | |  +-------------------------------+  |
|  | | Verified with exam cell; valid case. | |                                     |
|  | +--------------------------------------+ |                                     |
|  |                                          |                                     |
|  | Add Message:                             |                                     |
|  | [ Write response or note...            ] |                                     |
|  | (o) Public Reply   ( ) Internal Note     | <- Radio hidden for Complainants    |
|  |                          [ Post Message ]|                                     |
|  +------------------------------------------+                                     |
+-----------------------------------------------------------------------------------+
```
* **Role-Adaptive Action Panel (Right Column):**
  * **`STUDENT` / `FACULTY_STAFF`:** Sees metadata + `Confirm & Close` and `Reopen Grievance` buttons (only when `status === 'RESOLVED'` and within 7 days) + `Submit Feedback` rating form (`1–5` stars + comment).
  * **`COMMITTEE_STUDENT`:** Sees metadata + `Move to In Progress` / `Request Info` buttons + ability to post `Public Reply` or `Internal Note`. **No** `Assign` or `Resolve` buttons.
  * **`COMMITTEE_FACULTY`:** Sees full controls: `Assign Member`, `Update Priority`, `Request Info`, and `Resolve Grievance` (opens inline modal requiring `resolutionSummary` $\ge 20$ chars).

---

### Page 6: System Administrator & Audit Workspace (`/admin`)
*Directly modeled on the **split navy-left / white-right container** in your 4th inspiration screenshot.*

```text
+-----------------------------------------------------------------------------------+
|  System Administration                                                            |
|  Manage institutional accounts, grievance categories, and audit records.          |
|                                                                                   |
|  +--------------------+--------------------------------------------------------+  |
|  | [User Management]  |  User Accounts                        [ + Create User ]|  | <- #1E438A Active Tab
|  |                    |--------------------------------------------------------|  |
|  |  Categories        |  Search: [ Name or email... ]   Role: [ All Roles v ]  |  |
|  |                    |                                                        |  |
|  |  Audit Logs        |  Name        | Email            | Role      | Actions  |  |
|  |                    |  ------------|------------------|-----------|----------|  |
|  |  System Stats      |  Riya Verma  | riya@cw0.edu     | STUDENT   | Edit     |  |
|  |                    |  Dr. K. Sen  | ksen@cw0.edu     | COMM_FAC  | Reset PW |  |
|  |                    |                                                        |  |
|  +--------------------+--------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```
* **Audit Logs Tab View (Inside Right White Panel):**
  * Top-right action button: `[ Export CSV ]` (`44px` height).
  * Filter bar: `Action Type` dropdown + `Start Date` / `End Date` inputs.
  * Read-only table (`Timestamp`, `Actor`, `Role`, `Action`, `Target`, `Details`). No edit or delete buttons exist anywhere in the UI.