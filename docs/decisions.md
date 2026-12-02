# Architectural & Engineering Decisions — BUSY Class Booking

This file documents key technical decisions visible in the codebase and Git history, including rejected alternatives and genuinely revised/reversed decisions.

---

## Decision 1: Normalized Relational Schema with Append-Only `BookingHistory` and `Serializable` Transactions

- **Choice**: Keep `Session` and `Class` free of cached counter columns, model `Booking` as one unique row per `(memberId, sessionId)`, record all state changes in `BookingHistory`, and wrap `createBooking` / `cancelBooking` in PostgreSQL `Serializable` transactions (`runSerializableTransaction` in [bookings.service.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.service.js#L37-L51)).
- **Alternatives Rejected**:
  - Maintaining denormalized `bookedCount` / `waitlistCount` columns on `Session` (risk of drift if an update fails or runs out of order).
  - Running `count()` + `create()` / `update()` outside a transaction or at `ReadCommitted` without locking (would allow two concurrent requests to overbook a session's last seat).
- **Rationale**: Studio class sizes are small enough that `prisma.booking.count` indexed by `@@index([sessionId, status])` is fast and always consistent, while `Serializable` isolation prevents double-booking and race conditions during FIFO waitlist promotion.
- **Revision / Adjustment Observed (`0229c35`)**: During manual testing, `createBooking` and `cancelBooking` transaction timeouts were increased to `{ timeout: 15000 }` (and diagnostic error logging was added in [bookings.controller.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.controller.js#L161-L167)) to avoid premature timeouts against hosted Supabase PostgreSQL.

---

## Decision 2 (Reversed / Restricted): Restricting `POST /api/auth/register` to `STAFF` and Introducing `/api/instructors`

- **Initial Choice (`f0d8576`)**: `POST /api/auth/register` in [auth.routes.js](file:///d:/busy-class-booking/server/src/modules/auth/auth.routes.js) was left unauthenticated and created `User` accounts with `role: 'INSTRUCTOR'`.
- **Reversed / Final Choice (`0229c35`)**: Protected `POST /api/auth/register` with `authenticate, authorize('STAFF')`, and built a dedicated `STAFF`-only `/api/instructors` module ([instructors.routes.js](file:///d:/busy-class-booking/server/src/modules/instructors/instructors.routes.js)) with proper input validation, lowercase email normalization, `409` duplicate-email handling, and pagination for [InstructorsPage.jsx](file:///d:/busy-class-booking/client/src/pages/InstructorsPage.jsx).
- **Alternatives Rejected**:
  - Leaving `/api/auth/register` public (would allow anyone on the internet to create instructor accounts).
  - Deleting `POST /api/auth/register` outright (preserving it behind `STAFF` auth maintains backward compatibility without locking out the existing `STAFF` account or resetting the database).
- **Rationale**: In a staff-operated studio app, instructors should only be provisioned by `STAFF`, while `STAFF` bootstrap stays out of public endpoints.

---

## Decision 3 (Revised): Extending Session Conflict Detection to Single, Update, and Co-Instructor Endpoints

- **Initial Choice (`4d0666c`)**: Room and instructor overlap conflict detection was originally implemented only inside `createRecurringSessions` in [sessions.controller.js](file:///d:/busy-class-booking/server/src/modules/sessions/sessions.controller.js), with exact case-sensitive `room` comparison (`===`).
- **Revised Choice (`0229c35`)**: Extracted `ensureNoSessionConflict` and `getSessionForConflictDetection`, applied conflict checks to `createSession`, `updateSession`, and `addCoInstructor`, checked both `primaryInstructorId` and `coInstructors` on both sides of the comparison, and made room comparison case-insensitive (`.toLowerCase()`).
- **Alternatives Rejected**:
  - Keeping conflict detection only on recurring sessions (allowed double-booking rooms or co-instructors via single-session creation, edits, or co-instructor assignment).
  - Implementing PostgreSQL `EXCLUDE USING gist` range constraints at the SQL level (rejected to avoid custom raw-SQL migrations and keep conflict reason messages like `'Room conflict and Instructor conflict'` uniform in application code).
- **Rationale**: Ensuring consistent conflict enforcement across all scheduling paths prevents schedule collisions regardless of which endpoint `STAFF` uses.

---

## Decision 4 (Revised): Restricting Open CORS to `CLIENT_ORIGIN` Allowlist with Local Dev Fallback

- **Initial Choice (`0c8a6fd`)**: Configured `app.use(cors())`, permitting requests from any browser origin.
- **Revised Choice (`0229c35`)**: Updated [app.js](file:///d:/busy-class-booking/server/src/app.js#L14-L28) to parse comma-separated origins from `process.env.CLIENT_ORIGIN`. Requests with no `Origin` header, or when `CLIENT_ORIGIN` is unset/empty, are allowed; otherwise, only listed origins are permitted.
- **Alternatives Rejected**:
  - Keeping `app.use(cors())` in production (overly permissive for deployed environments).
  - Requiring `CLIENT_ORIGIN` unconditionally (would break local development if `CLIENT_ORIGIN` is omitted in `.env` or if Vite starts on a fallback port).
- **Rationale**: Supports frictionless local development while allowing strict origin control in deployment via environment configuration.

---

## Decision 5: Soft-Archiving Classes (`archivedAt`) Instead of Deleting Classes

- **Choice**: Classes use an `archivedAt` nullable timestamp (`PATCH /api/classes/:id/archive` and `PATCH /api/classes/:id/restore` in [classes.routes.js](file:///d:/busy-class-booking/server/src/modules/classes/classes.routes.js)) rather than a `DELETE` endpoint.
- **Alternatives Rejected**:
  - Hard-deleting `Class` rows (blocked by `Session.classId` `ON DELETE RESTRICT` or would orphan/cascade-delete historical sessions, bookings, and attendance records).
- **Rationale**: Preserves historical attendance and dashboard analytics while hiding retired classes from active scheduling dropdowns.

---

## Decision 6: Tracking Dismissed Membership Alerts per `(memberId, expiryDate)`

- **Choice**: Store dismissals in `MemberAlertDismissal` with `@@unique([memberId, expiryDate])` ([schema.prisma](file:///d:/busy-class-booking/server/prisma/schema.prisma#L122-L131)) and match `dismissal.expiryDate.getTime() === member.membershipExpiresAt.getTime()` in [alerts.service.js](file:///d:/busy-class-booking/server/src/modules/alerts/alerts.service.js#L15-L16).
- **Alternatives Rejected**:
  - Adding a boolean `alertDismissed` column on `Member` (would require remembering to reset the flag every time `membershipExpiresAt` is renewed, or future expiry cycles would remain permanently silenced).
- **Rationale**: Automatically invalidates old dismissals whenever a member's `membershipExpiresAt` changes to a new renewal date without coupling `members.service.js` to alert logic.

---

## Decision 7: Phased Frontend Delivery Using `PlaceholderPage` Before Full UI Expansion

- **Choice**: In `40fcf89`, built the authentication flow, layout shell, `DashboardPage`, and `ClassesPage` first while routing unbuilt sections to [PlaceholderPage.jsx](file:///d:/busy-class-booking/client/src/pages/PlaceholderPage.jsx), then replaced every placeholder route with real pages in `0229c35` and configured `VITE_API_URL` in [api.js](file:///d:/busy-class-booking/client/src/services/api.js#L4-L6).
- **Alternatives Rejected**:
  - Waiting until all eight pages were built before wiring routing, auth guards, and layout.
- **Rationale**: Validated JWT login, role-based navigation (`STAFF` vs `INSTRUCTOR`), and shared layout patterns early before implementing each domain screen.
