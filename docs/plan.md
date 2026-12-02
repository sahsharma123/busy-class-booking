# Project Plan & Development Sequence — BUSY Class Booking

This document reflects the actual development sequence recorded in the repository's Git history and project files. Formal hour estimates and original sprint/task budgets were not stored in the repository and are explicitly noted as unknown rather than invented.

---

## 1. Development Sequence (From Git History)

1. **Project Initialization (`3bff10f`)**
   - Set up monorepo structure (`client/`, `server/`, `docs/`), React + Vite + Tailwind CSS v4 frontend dependencies, Express server dependencies, and empty documentation placeholders in `docs/`.
2. **Server Foundation & Styling Cleanup (`0c8a6fd`)**
   - Created Express entrypoint (`server/src/server.js`), Express app (`server/src/app.js`) with `cors()`, `express.json()`, and `GET /` health check; trimmed boilerplate template CSS in `client/src/index.css`.
3. **Prisma Setup, Schema & Initial Migration (`5260188`, `7921044`, `7ab2399`)**
   - Configured `prisma.config.ts` (`DIRECT_URL`) and `server/.gitignore`.
   - Defined all core models and enums in `server/prisma/schema.prisma` (`User`, `Class`, `Session`, `SessionInstructor`, `Member`, `Booking`, `BookingHistory`, `MemberAlertDismissal`, `Role`, `BookingStatus`).
   - Generated and applied the initial PostgreSQL/Supabase migration (`20261130152710_init`).
4. **Authentication & RBAC (`f0d8576`)**
   - Added `bcrypt` and `jsonwebtoken`, shared Prisma client (`config/prisma.js`), JWT verification (`auth.middleware.js`), role authorization (`role.middleware.js`), and `/api/auth` endpoints.
5. **Core Backend Domain Modules (`c43059f` through `fc82bfb`)**
   - **Classes (`c43059f`)**: CRUD plus soft-archive and restore (`PATCH /:id/archive`, `GET /archived`, `PATCH /:id/restore`).
   - **Members (`faff44e`)**: Staff-only member CRUD and validation.
   - **Sessions (`4af9e30`)**: Staff-only session creation/updates/deletion and role-scoped reads.
   - **Bookings (`e10e381`)**: Capacity check, `WAITLISTED` fallback, `Serializable` transactions, cancellation with FIFO waitlist promotion, and `BookingHistory` audit trail.
   - **Co-Instructors (`1dc30ec`)**: `SessionInstructor` assignment/listing/removal and instructor read access to co-taught sessions.
   - **Attendance & CSV Export (`063a57c`)**: Marking `BOOKED` -> `ATTENDED`/`NO_SHOW`, audit history recording, and RFC-escaped CSV export.
   - **Recurring Sessions (`4d0666c`)**: Weekly recurrence generator (`POST /api/sessions/recurring`) with room/instructor conflict skipping and reporting.
   - **Dashboard Analytics (`5815909`)**: Role-scoped overview KPIs, booking status breakdown, per-class breakdown, and 8-week attendance trend.
   - **Search, Pagination & Alerts (`fc82bfb`)**: Added query filtering/sorting/pagination to members, sessions, and bookings, plus `/api/alerts/membership-expiry` and dismissal persistence.
6. **Frontend Rollout & End-to-End Integration (`40fcf89`, `0229c35`)**
   - **Phase A (`40fcf89`)**: Built login, `ProtectedRoute`, `RoleRoute`, `DashboardLayout`, `Sidebar`, `DashboardPage`, and full `ClassesPage`, with `PlaceholderPage` stubs for the remaining routes.
   - **Phase B (`0229c35`)**: Added backend `instructors` CRUD module (`/api/instructors`), replaced all `PlaceholderPage` routes with `SessionsPage`, `MembersPage`, `BookingsPage`, `AttendancePage`, `AlertsPage`, and `InstructorsPage`, fixed conflict detection across single/update/co-instructor endpoints, raised booking transaction timeouts to 15s, added `VITE_API_URL` and `CLIENT_ORIGIN` environment configuration, restricted `POST /api/auth/register` to `STAFF`, and wrote root/client READMEs.

---

## 2. Priorities & Trade-offs

- **Priority 1 — Data Integrity & Core Studio Rules First**: The backend schema, transactions (waitlist FIFO promotion), audit history (`BookingHistory`), and role scoping were built and verified before most UI screens.
- **Priority 2 — Operational Staff & Instructor Workflows**: Features directly needed for daily studio operations (classes, members, instructors, recurring scheduling, conflict checks, bookings, attendance/CSV, expiry alerts, dashboard) were prioritized over secondary portals.
- **Priority 3 — Security & Deployment Readiness Cleanup**: Hardening `POST /api/auth/register`, configuring `CLIENT_ORIGIN` and `VITE_API_URL`, and updating documentation were completed after manual testing of the integrated app.

---

## 3. Effort Estimates

- **Not Recorded / Unknown**: Exact planned hours, story points, and sprint estimates per task were not tracked in repository files and are omitted rather than fabricated.
- **Actual Sequence Timing (from Git timestamps)**: Git history spans three calendar dates (`2026-11-30` setup/schema, `2026-12-01` backend modules and initial frontend, `2026-12-02` remaining frontend pages, bugfixes, and QA cleanup).

---

## 4. What Was Cut or Deferred

- **Member Self-Service Portal & Online Payments**: Deferred to keep scope focused on studio `STAFF` and `INSTRUCTOR` operations.
- **Email/SMS Notifications & Cron Jobs**: Expiry alerts and waitlist promotions are handled synchronously/in-app rather than via external messaging services.
- **Automated Test Suite**: Cut in favor of manual end-to-end verification and automated static/build checks (`eslint`, `vite build`, `node --check`, `prisma validate`).
- **Live Production Hosting**: Prepared via `.env.example` (`VITE_API_URL`, `CLIENT_ORIGIN`) and `README.md`, while actual frontend/backend deployment remains deferred.
- **Minor UI Extras**: Session deletion UI (backend endpoint exists) and editing co-instructors inside the edit-session form (handled in the session details modal instead) were left out to keep the UI straightforward.
