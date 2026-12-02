# Architecture — BUSY Class Booking

## 1. System Overview

BUSY Class Booking is a studio class, session, membership, booking, and attendance management web application built as a decoupled client–server system:

- **Frontend (`client/`)**: React 19 + Vite single-page application (JavaScript) styled with Tailwind CSS v4 (`@tailwindcss/vite`), using `react-router-dom` for routing, `axios` for HTTP requests, and `lucide-react` for icons.
- **Backend (`server/`)**: Node.js + Express 5 REST API (CommonJS) organized into feature modules (`routes`, `controller`, `service`) with JWT authentication and role-based middleware.
- **Database**: PostgreSQL hosted on Supabase, accessed through Prisma 6 (`@prisma/client`).

---

## 2. Frontend Architecture (`client/`)

- **Entry & Routing**: [main.jsx](file:///d:/busy-class-booking/client/src/main.jsx) wraps [App.jsx](file:///d:/busy-class-booking/client/src/App.jsx) in `BrowserRouter`.
  - Public route: `/login` ([LoginPage.jsx](file:///d:/busy-class-booking/client/src/pages/LoginPage.jsx)).
  - Authenticated layout: [ProtectedRoute.jsx](file:///d:/busy-class-booking/client/src/routes/ProtectedRoute.jsx) checks `getAuth()?.token` and wraps [DashboardLayout.jsx](file:///d:/busy-class-booking/client/src/layouts/DashboardLayout.jsx) (top bar + responsive [Sidebar.jsx](file:///d:/busy-class-booking/client/src/components/Sidebar.jsx)).
  - Shared authenticated pages (`STAFF` and `INSTRUCTOR`): `/dashboard`, `/sessions`, `/attendance`.
  - `STAFF`-only routes guarded by [RoleRoute.jsx](file:///d:/busy-class-booking/client/src/routes/RoleRoute.jsx): `/classes`, `/members`, `/bookings`, `/alerts`, `/instructors`.
- **Auth State**: [auth.js](file:///d:/busy-class-booking/client/src/utils/auth.js) stores `{ token, user }` as JSON in `localStorage` under the key `busy_auth`.
- **API Client**: [api.js](file:///d:/busy-class-booking/client/src/services/api.js) creates a shared Axios instance with `baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api'` and attaches `Authorization: Bearer <token>` on every outgoing request via a request interceptor.

---

## 3. Backend Architecture (`server/`)

- **Server Entry & App Setup**:
  - [server.js](file:///d:/busy-class-booking/server/src/server.js) loads `.env` via `dotenv`, imports `app`, and listens on `process.env.PORT || 5000`.
  - [app.js](file:///d:/busy-class-booking/server/src/app.js) configures CORS and `express.json()`, mounts nine API route prefixes, and exposes a health check at `GET /`.
- **Modular Structure (`server/src/modules/`)**:
  - `/api/auth` — login, staff-protected register, `/me`, `/staff-test`
  - `/api/classes` — class catalogue CRUD plus archive/restore (`STAFF` only)
  - `/api/members` — member CRUD, search, status/expiry filtering, pagination (`STAFF` only)
  - `/api/instructors` — instructor user CRUD, search, pagination (`STAFF` only)
  - `/api/sessions` — single and weekly recurring sessions, room/instructor conflict detection, co-instructor management (reads scoped by role; writes `STAFF` only)
  - `/api/bookings` — booking creation with capacity/waitlist, filtering/pagination, detail history, cancellation with FIFO waitlist promotion (`STAFF` only)
  - `/api/attendance` — session roster, marking `ATTENDED`/`NO_SHOW`, CSV export (`STAFF` and `INSTRUCTOR`, scoped to assigned sessions for instructors)
  - `/api/dashboard` — KPI overview, booking status breakdown, per-class breakdown, 8-week attendance trend (`STAFF` and `INSTRUCTOR`, scoped by role)
  - `/api/alerts` — expired and expiring-soon (next 7 days) membership alerts and per-expiry-date dismissal (`STAFF` only)
- **Database Client**: [prisma.js](file:///d:/busy-class-booking/server/src/config/prisma.js) exports a single shared `PrismaClient` instance used by all service files.

---

## 4. Database & Prisma Setup

- Prisma schema lives in [schema.prisma](file:///d:/busy-class-booking/server/prisma/schema.prisma) with the initial SQL migration in [migration.sql](file:///d:/busy-class-booking/server/prisma/migrations/20261130152710_init/migration.sql).
- Runtime queries use `DATABASE_URL` (Supabase PostgreSQL pooler connection in local `.env`).
- Prisma CLI operations (`npx prisma migrate deploy`, `npx prisma validate`) use `DIRECT_URL` configured in [prisma.config.ts](file:///d:/busy-class-booking/server/prisma.config.ts).

---

## 5. Authentication & Authorization

- **Password Storage**: Passwords are hashed with `bcrypt` (10 salt rounds) in `auth.service.js` and `instructors.service.js`.
- **Token Issuance**: `POST /api/auth/login` verifies credentials and signs a JWT (`jsonwebtoken`) containing `{ id: user.id, role: user.role }` with `process.env.JWT_SECRET` and `expiresIn: '1d'`.
- **Request Middleware**:
  - [auth.middleware.js](file:///d:/busy-class-booking/server/src/middleware/auth.middleware.js) validates `Authorization: Bearer <token>` and attaches the decoded payload to `req.user` (`401` on missing/invalid/expired token).
  - [role.middleware.js](file:///d:/busy-class-booking/server/src/middleware/role.middleware.js) checks `req.user.role` against allowed roles (`403` on insufficient permissions).
- **Object-Level Scoping for Instructors**: For `INSTRUCTOR` users, `sessions.service.js`, `attendance.controller.js`, and `dashboard.service.js` filter sessions and bookings so instructors only see or mark attendance for sessions where they are `primaryInstructorId` or listed in `SessionInstructor`.
- **User Provisioning**: `POST /api/auth/register` is protected by `authenticate, authorize('STAFF')` and creates `INSTRUCTOR` accounts; the UI manages instructors through `/api/instructors`. There is no public self-registration route or seed script for `STAFF` accounts.

---

## 6. API Communication & CORS

- The frontend sends JSON requests (and requests `responseType: 'blob'` for attendance CSV downloads) to `VITE_API_URL` (defaulting to `http://localhost:5000/api`).
- In [app.js](file:///d:/busy-class-booking/server/src/app.js#L14-L28), CORS checks `process.env.CLIENT_ORIGIN` (comma-separated origins):
  - When `CLIENT_ORIGIN` is unset or empty (the default in local `server/.env`), all origins are allowed so local Vite development works on any port without extra setup.
  - When `CLIENT_ORIGIN` is set, only listed origins (and requests without an `Origin` header, such as server-to-server or CLI requests) are allowed.

---

## 7. Representative End-to-End Request (`PATCH /api/bookings/:id/cancel`)

1. **Client Action**: On [BookingsPage.jsx](file:///d:/busy-class-booking/client/src/pages/BookingsPage.jsx), a `STAFF` user opens a booking's details modal and confirms cancellation. The client calls `api.patch('/bookings/' + id + '/cancel')`.
2. **Axios Interceptor**: [api.js](file:///d:/busy-class-booking/client/src/services/api.js) reads the JWT from `localStorage` (`busy_auth`) and adds `Authorization: Bearer <token>`.
3. **Express Middleware**: [app.js](file:///d:/busy-class-booking/server/src/app.js) runs CORS validation and `express.json()`, then routes `/api/bookings` to [bookings.routes.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.routes.js).
4. **Auth & Role Check**: `authenticate` verifies the JWT signature and sets `req.user`; `authorize('STAFF')` confirms `req.user.role === 'STAFF'`.
5. **Controller Validation**: `cancelBooking` in [bookings.controller.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.controller.js) checks that `req.params.id` matches `UUID_PATTERN` (`400` otherwise) and invokes `bookingsService.cancelBooking({ bookingId, actorId: req.user.id })`.
6. **Transactional Service Logic**: `cancelBooking` in [bookings.service.js](file:///d:/busy-class-booking/server/src/modules/bookings/bookings.service.js) runs inside `runSerializableTransaction` (PostgreSQL `Serializable` isolation, 15-second timeout, up to 3 retries on Prisma `P2034` serialization errors):
   - Confirms the booking exists (`404`) and has status `BOOKED` or `WAITLISTED` (`409` otherwise).
   - Updates the booking's `status` to `CANCELLED` and inserts a `BookingHistory` row (`action: 'BOOKING_CANCELLED'`).
   - If the cancelled booking was `BOOKED`, queries the oldest `WAITLISTED` booking for that session (`orderBy: [{ bookedAt: 'asc' }, { id: 'asc' }]`), promotes it to `BOOKED`, and inserts a `BookingHistory` row (`action: 'WAITLIST_PROMOTED'`).
   - Returns the updated booking with member, session, and ordered `history`.
7. **Response & UI Update**: The controller responds `200` with JSON `{ message, data }`; `BookingsPage.jsx` closes the modal, displays the confirmation notice, and reloads the paginated bookings list.

---

## 8. Deployment Architecture (Planned — Not Yet Live)

- **Current Status**: The application runs **locally** during development and manual QA (React/Vite dev server on `http://localhost:5173`, Express API on `http://localhost:5000`, connected to a hosted Supabase PostgreSQL database configured in `server/.env`). **No live production frontend or backend deployment is currently running.**
- **Planned Deployment Topology**:
  - **Frontend (Planned)**: Static build (`cd client && npm run build` outputting `client/dist/`) hosted on a static/SPA hosting platform with `VITE_API_URL` baked in at build time. Specific hosting provider is not finalized in the repository.
  - **Backend (Planned)**: Node.js Express server (`cd server && npm start`) hosted on a Node-compatible cloud service with `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `PORT`, and `CLIENT_ORIGIN` set to the deployed frontend URL. Specific hosting provider is not finalized in the repository.
  - **Database**: Supabase PostgreSQL (already provisioned and used via `server/.env`), with schema migrations applied via `npx prisma migrate deploy` using `DIRECT_URL`.

---

## 9. Features Deliberately Not Built

- **Member Self-Service Portal**: Only `STAFF` and `INSTRUCTOR` users log in; `Member` records have no passwords or user accounts.
- **Payments & Billing**: No payment gateway, invoices, or subscription billing integration.
- **Automated Notifications / Background Jobs**: Membership expiry alerts and waitlist promotions are surfaced in the UI only; no email/SMS notifications or scheduled cron jobs were built.
- **Public Registration & Password Reset Flows**: No self-signup page or forgot-password email flow; `STAFF` creates and updates instructor credentials via `/instructors`.
- **Co-Instructor Editing in Session Edit Modal & Session Delete UI**: While the backend supports `DELETE /api/sessions/:id` and session co-instructor management via the Session Details modal, `SessionsPage.jsx` intentionally keeps co-instructor management inside the details modal and omits a session delete button in the UI.
- **Refresh Tokens / Token Revocation**: JWTs are stateless with a fixed `1d` expiry; logging out clears `localStorage` on the client without server-side token blacklisting.
- **Automated Test Suite**: Verification relies on `eslint`, Vite build, `node --check`, `prisma validate`, and manual end-to-end API/UI testing; no Jest/Vitest/Playwright suite was added.
