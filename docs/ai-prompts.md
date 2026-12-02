# AI-Assisted Development Log — BUSY Class Booking

This log documents how AI tools were used during the project based on available Git history and recorded session context. Exact verbatim prompt transcripts from earlier development sessions are not stored in the repository; therefore, earlier phases are documented as **reconstructed summaries** rather than verbatim quotes.

---

## 1. Summary of AI-Assisted Phases

### Phase 1: Project Scaffold & Prisma Documentation Setup (Reconstructed Summary)
- **Observed Artifacts (`3bff10f`, `0c8a6fd`, `5260188`)**: Initialized Vite + React + Tailwind CSS v4 frontend, Express + CORS backend, Prisma 6 config (`prisma.config.ts`), and AI-tool skill files under `server/.agents/`, `server/.claude/`, `server/.cursor/`, and `server/.devin/` for Prisma platform/composer concepts.
- **Reconstructed Summary of Usage**: AI assistance was used to scaffold the client/server folder structure, wire initial Express middleware, and configure Prisma 6 with Supabase PostgreSQL (`DATABASE_URL` and `DIRECT_URL`).

### Phase 2: Database Schema & Incremental Backend Modules (Reconstructed Summary)
- **Observed Artifacts (`7921044` through `fc82bfb`)**: Built `schema.prisma` and implemented each backend module sequentially (`auth`, `classes`, `members`, `sessions`, `bookings`, `co-instructors`, `attendance` + CSV export, `recurring` sessions, `dashboard`, `alerts`, and search/pagination).
- **Reconstructed Summary of Usage**: AI assistance helped generate controller validation helpers (`UUID_PATTERN`, date parsing, pagination parsing), Prisma queries, `Serializable` booking/waitlist transactions, and role-scoping filters (`STAFF` vs `INSTRUCTOR`).

### Phase 3: Frontend Shell & Full Workspace Pages (Reconstructed Summary)
- **Observed Artifacts (`40fcf89`, `0229c35`)**: Built `LoginPage`, `ProtectedRoute`, `RoleRoute`, `DashboardLayout`, `Sidebar`, and `ClassesPage` first (`PlaceholderPage` for remaining routes), then built `SessionsPage`, `MembersPage`, `BookingsPage`, `AttendancePage`, `AlertsPage`, and `InstructorsPage` along with the `/api/instructors` backend module.
- **Reconstructed Summary of Usage**: AI assistance helped build responsive table/card layouts, modal workflows, Axios request interceptor auth wiring, and consistent error/notice banners across pages.

### Phase 4: Manual Testing Fixes, QA Security Cleanup & Documentation (Observed Session Context + `0229c35`)
- **Observed Artifacts (`0229c35`, current `docs/` task)**:
  - Fixed session conflict detection gaps across single/update/co-instructor endpoints.
  - Raised booking/cancellation Prisma transaction timeout to 15 seconds and added diagnostic error logging.
  - Added `CLIENT_ORIGIN` CORS configuration and `VITE_API_URL` environment support, plus root `README.md` and `.env.example` files.
  - **Reconstructed summary of QA cleanup prompt**: Inspect `POST /api/auth/register` and its frontend usage, restrict unauthenticated users from creating instructor accounts while preserving `STAFF`-only instructor creation and existing `STAFF` access without resetting the database, replace the default Vite `client/README.md`, review CORS for local dev, and run lint/build/syntax/Prisma/`git diff --check` checks.
  - **Reconstructed summary of documentation prompt**: Complete the five `docs/` assignment files (`architecture.md`, `schema.md`, `plan.md`, `decisions.md`, `ai-prompts.md`) based strictly on the actual code, Prisma schema, Git history, and READMEs without inventing details or modifying application code.

---

## 2. Actual Examples of Incorrect Approaches & How They Were Corrected

### Example 1: Partial Session Conflict Detection (`4d0666c` -> `0229c35`)
- **Incorrect / Incomplete Approach**: The initial recurring-sessions implementation (`4d0666c`) only ran room and instructor overlap checks inside `createRecurringSessions`, and compared room names with strict case-sensitive equality (`candidate.room === existingSession.room`). Single-session creation (`createSession`), session edits (`updateSession`), and co-instructor assignments (`addCoInstructor`) did not check for conflicts at all, and `"Studio A"` vs `"studio a"` would not register as a room conflict.
- **How It Was Corrected (`0229c35`)**: Extracted a shared `ensureNoSessionConflict` helper and `getSessionForConflictDetection` query in [sessions.controller.js](file:///d:/busy-class-booking/server/src/modules/sessions/sessions.controller.js#L264-L301) and [sessions.service.js](file:///d:/busy-class-booking/server/src/modules/sessions/sessions.service.js#L57-L71), checked both primary and co-instructor IDs, normalized room comparison with `.toLowerCase()`, and wired conflict checks into `createSession`, `updateSession`, and `addCoInstructor`.

### Example 2: Unauthenticated `POST /api/auth/register` Exposed Alongside `STAFF`-Only `/api/instructors` (`f0d8576` -> `0229c35`)
- **Incorrect Approach**: Early auth scaffolding left `POST /api/auth/register` completely public and hardcoded `role: 'INSTRUCTOR'`, even after `STAFF`-only instructor management was added under `/api/instructors`. Meanwhile, `client/README.md` still contained the default Vite template.
- **How It Was Corrected (`0229c35`)**: Inspected frontend usage (confirming `client/` never calls `/api/auth/register`) and the bootstrap setup (confirming no seed script exists and the existing `STAFF` account would remain unaffected), then added `authenticate, authorize('STAFF')` to `POST /api/auth/register` in [auth.routes.js](file:///d:/busy-class-booking/server/src/modules/auth/auth.routes.js#L8) and replaced [client/README.md](file:///d:/busy-class-booking/client/README.md) with project-specific instructions.

### Example 3: Booking Transaction Timeout Under Hosted Supabase Latency (`e10e381` -> `0229c35`)
- **Problem Observed**: During manual testing of booking creation and cancellation against the hosted Supabase database, `Serializable` transactions could fail or exceed Prisma's default interactive transaction timeout (5 seconds).
- **How It Was Corrected (`0229c35`)**: Updated `createBooking` and `cancelBooking` in [bookings.service.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.service.js#L96) to pass `{ timeout: 15000 }` to `runSerializableTransaction`, and added sanitized error metadata logging (`name`, `code`, `message`, `meta`) in [bookings.controller.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.controller.js#L161-L167).

### Example 4: Verification Adjustment in Sandboxed Environment (Observed QA Session)
- **Incorrect Attempt**: During QA verification of the auth middleware changes, running an automated `fetch` test against a locally bound `127.0.0.1` port inside the sandboxed terminal failed with `EACCES`.
- **How It Was Corrected**: Verified the `POST /api/auth/register` Express middleware stack (`authenticate` -> `authorize('STAFF')`) directly in-process with `jsonwebtoken` tokens (`401` unauthenticated, `403` for `INSTRUCTOR`, pass-through for `STAFF`), alongside `eslint`, `vite build`, `node --check`, `npx prisma validate`, and `git diff --check`.

---

## 3. Reflection on AI-Assisted Workflow

- **What Worked Well**: Generating consistent boilerplate across Express modules, Prisma queries, input validation, and responsive Tailwind UI components accelerated development significantly.
- **What Required Human / QA Review**: Security boundaries (like the leftover public `/api/auth/register` route), edge-case consistency (conflict checks across all session endpoints, transaction timeouts against hosted PostgreSQL), and keeping documentation aligned with actual behavior rather than template defaults all required explicit inspection and follow-up fixes.
- **Unknowns**: Original prompt wording from `2026-11-30` and `2026-12-01` sessions was not archived in the repository, so only the observed artifacts and final QA/documentation session context are treated as direct evidence.
