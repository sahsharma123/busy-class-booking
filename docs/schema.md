# Database Schema — BUSY Class Booking

The PostgreSQL schema is defined in [schema.prisma](file:///d:/busy-class-booking/server/prisma/schema.prisma) and applied by [migration.sql](file:///d:/busy-class-booking/server/prisma/migrations/20261130152710_init/migration.sql).

## Entity-Relationship Diagram

```mermaid
erDiagram
    User {
        string id PK
        string name
        string email UK
        Role role
    }

    Class {
        string id PK
        string title
        string discipline
        int defaultDuration
        int defaultCapacity
        datetime archivedAt
    }

    Session {
        string id PK
        string classId FK
        string primaryInstructorId FK
        string room
        datetime startTime
        int duration
        int capacity
    }

    SessionInstructor {
        string id PK
        string sessionId FK
        string instructorId FK
    }

    Member {
        string id PK
        string name
        string email
        string phone
        datetime membershipExpiresAt
    }

    Booking {
        string id PK
        string memberId FK
        string sessionId FK
        BookingStatus status
        datetime bookedAt
    }

    BookingHistory {
        string id PK
        string bookingId FK
        string actorId FK
        string action
        datetime createdAt
    }

    MemberAlertDismissal {
        string id PK
        string memberId FK
        datetime expiryDate
        datetime dismissedAt
    }

    Class ||--o{ Session : "schedules"
    User ||--o{ Session : "leads as primary"
    Session ||--o{ SessionInstructor : "has co-instructor"
    User ||--o{ SessionInstructor : "co-teaches"
    Session ||--o{ Booking : "contains"
    Member ||--o{ Booking : "books"
    Booking ||--o{ BookingHistory : "records"
    User ||--o{ BookingHistory : "acts in"
    Member ||--o{ MemberAlertDismissal : "has dismissal"
```

---

## 1. Enums

- **`Role`**: `STAFF`, `INSTRUCTOR`
- **`BookingStatus`**: `BOOKED`, `WAITLISTED`, `CANCELLED`, `ATTENDED`, `NO_SHOW`

---

## 2. Models & Columns

### `User`
Stores staff and instructor accounts (no separate table for `Member` logins).

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | UUID primary key |
| `name` | `String` | Required | |
| `email` | `String` | `@unique`, required | Normalized lowercase in `instructors` controller |
| `password` | `String` | Required | `bcrypt` hash (10 rounds) |
| `role` | `Role` | Required | `STAFF` or `INSTRUCTOR` |
| `createdAt` | `DateTime` | `@default(now())` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `Class`
Reusable class templates used to schedule sessions.

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `title` | `String` | Required | |
| `description` | `String?` | Nullable | |
| `discipline` | `String` | Required | e.g., Yoga, Pilates |
| `defaultDuration` | `Int` | Required | Minutes |
| `defaultCapacity` | `Int` | Required | Default max booked capacity |
| `archivedAt` | `DateTime?` | Nullable | Non-null means soft-archived |
| `createdAt` | `DateTime` | `@default(now())` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `Session`
Scheduled class occurrences.

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `classId` | `String` | FK -> `Class(id)` | `ON DELETE RESTRICT` |
| `primaryInstructorId` | `String` | FK -> `User(id)` | `ON DELETE RESTRICT` |
| `room` | `String` | Required | |
| `startTime` | `DateTime` | Required | Session start timestamp (UTC) |
| `duration` | `Int` | Required | Minutes |
| `capacity` | `Int` | Required | Max `BOOKED` count before waitlisting |
| `createdAt` | `DateTime` | `@default(now())` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `SessionInstructor`
Join table assigning co-instructors to sessions.

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `sessionId` | `String` | FK -> `Session(id)` | `ON DELETE CASCADE` |
| `instructorId` | `String` | FK -> `User(id)` | `ON DELETE CASCADE` |

### `Member`
Studio members who book sessions (managed by `STAFF`; no login credentials).

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `name` | `String` | Required | |
| `email` | `String?` | Nullable | Not unique at DB level |
| `phone` | `String?` | Nullable | |
| `membershipExpiresAt` | `DateTime?` | Nullable | `null` = no expiry restriction |
| `createdAt` | `DateTime` | `@default(now())` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `Booking`
Links a `Member` to a `Session` with booking/attendance status.

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `memberId` | `String` | FK -> `Member(id)` | `ON DELETE RESTRICT` |
| `sessionId` | `String` | FK -> `Session(id)` | `ON DELETE RESTRICT` |
| `status` | `BookingStatus` | `@default(BOOKED)` | Current booking state |
| `bookedAt` | `DateTime` | `@default(now())` | Used for FIFO waitlist ordering |
| `updatedAt` | `DateTime` | `@updatedAt` | |

### `BookingHistory`
Append-only audit log of booking lifecycle events.

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `bookingId` | `String` | FK -> `Booking(id)` | `ON DELETE RESTRICT` |
| `actorId` | `String` | FK -> `User(id)` | `ON DELETE RESTRICT` |
| `action` | `String` | Required | e.g., `BOOKING_CREATED`, `BOOKING_CANCELLED`, `WAITLIST_PROMOTED`, `ATTENDANCE_MARKED`, `NO_SHOW_MARKED` |
| `note` | `String?` | Nullable | Context message |
| `createdAt` | `DateTime` | `@default(now())` | |

### `MemberAlertDismissal`
Tracks dismissed membership expiry alerts per member and specific expiry date.

| Column | Prisma Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid())` | |
| `memberId` | `String` | FK -> `Member(id)` | `ON DELETE CASCADE` |
| `expiryDate` | `DateTime` | Required | Snapshot of `Member.membershipExpiresAt` |
| `dismissedAt` | `DateTime` | `@default(now())` | |

---

## 3. Relationships & Database Constraints

- **One-to-Many**:
  - `Class` -> `Session` (`Session.classId`)
  - `User` -> `Session` (`Session.primaryInstructorId`)
  - `User` -> `BookingHistory` (`BookingHistory.actorId`)
  - `Member` -> `Booking` (`Booking.memberId`)
  - `Session` -> `Booking` (`Booking.sessionId`)
  - `Booking` -> `BookingHistory` (`BookingHistory.bookingId`)
  - `Member` -> `MemberAlertDismissal` (`MemberAlertDismissal.memberId`, cascade delete)
- **Many-to-Many**:
  - `Session` <-> `User` (co-instructors) through `SessionInstructor` (cascade delete on both foreign keys).
- **Unique Constraints & Indexes**:
  - `User_email_key`: `@unique` on `User.email`
  - `SessionInstructor_sessionId_instructorId_key`: `@@unique([sessionId, instructorId])` prevents duplicate co-instructor assignments on the same session
  - `Booking_memberId_sessionId_key`: `@@unique([memberId, sessionId])` prevents a member from having more than one booking record per session
  - `MemberAlertDismissal_memberId_expiryDate_key`: `@@unique([memberId, expiryDate])` makes dismissal idempotent per `(memberId, expiryDate)`
  - `Booking_sessionId_status_idx`: `@@index([sessionId, status])` supports capacity counts (`BOOKED`) and waitlist lookups (`WAITLISTED`)
  - `BookingHistory_bookingId_createdAt_idx`: `@@index([bookingId, createdAt])` supports ordered history reads

---

## 4. Application-Level Rules (Enforced in Controllers & Services)

- **Role Integrity**: `sessions.service.js` filters instructor lookups by `{ id, role: 'INSTRUCTOR' }` so `STAFF` users cannot be assigned as session instructors or co-instructors.
- **Primary vs. Co-Instructor Separation**: `sessions.controller.js` rejects adding the session's `primaryInstructorId` as a co-instructor (`409`).
- **Soft-Archiving Classes**: Archived classes (`archivedAt !== null`) remain linked to past sessions and cannot be used to create or update sessions (`400`).
- **Session Overlap & Conflict Detection**: `sessions.controller.js` blocks overlapping time windows `[startTime, startTime + duration)` when either the room matches (case-insensitive) or any instructor (primary or co-instructor) overlaps. Enforced on single session create, recurring session generation (skipping conflicting slots and returning a conflict summary), session update, and co-instructor assignment.
- **Session Deletion Guard**: `sessions.controller.js` prevents deleting a session if `countBookings(sessionId) > 0` (`409`).
- **Membership Expiry on Booking**: `bookings.service.js` rejects new bookings if `member.membershipExpiresAt < new Date()` (`409`).
- **Capacity, Waitlist & FIFO Promotion**: Inside a `Serializable` transaction (up to 3 retries on `P2034`, 15s timeout), `createBooking` assigns `BOOKED` if `bookedCount < session.capacity` or `WAITLISTED` otherwise. `cancelBooking` allows cancelling only `BOOKED` or `WAITLISTED` bookings and, when cancelling a `BOOKED` slot, promotes the oldest `WAITLISTED` booking ordered by `[{ bookedAt: 'asc' }, { id: 'asc' }]`. Rebooking the same `(memberId, sessionId)` after cancellation is blocked by the `@@unique([memberId, sessionId])` constraint.
- **Attendance State Machine**: `attendance.service.js` only allows marking `ATTENDED` or `NO_SHOW` when current status is `BOOKED` (`409` otherwise).
- **Alert Window & Re-Triggering**: `alerts.service.js` flags members with `membershipExpiresAt` before `todayStart + 8 days` (UTC) unless a `MemberAlertDismissal` exists matching that exact `expiryDate` timestamp. Updating a member's `membershipExpiresAt` to a new date automatically allows a future alert when the new date enters the window.

---

## 5. Denormalization

- The schema is **normalized** with no duplicated summary counters (for example, `Session` does not store `bookedCount` or `waitlistCount`, and `Class` does not store `sessionCount`).
- Counts and status breakdowns are computed directly from `Booking` and `Session` rows via `count`, `groupBy`, or nested queries in `bookings.service.js` and `dashboard.service.js`.
- `Booking.status` represents the current state while `BookingHistory` stores the full immutable event log, avoiding expensive event-replay queries on list endpoints.

---

## 6. Scalability Considerations at 100x Data

If data grows 100x (e.g., from hundreds of sessions/bookings to tens of thousands of sessions and hundreds of thousands of bookings), the current implementation has several specific bottlenecks to address:

1. **Full-Table Session Fetch for Conflict Detection (`sessions.service.js`)**:
   - Currently `getSessionsForConflictDetection()` loads **every** `Session` row and its `coInstructors` into Node memory on every session create, update, or co-instructor add.
   - *At 100x*: Replace with a bounded PostgreSQL query filtering sessions around the candidate time window (e.g., `startTime` within `[candidateStart - maxDuration, candidateEnd]`) and add an index on `Session(startTime)`.
2. **In-Memory Dashboard Aggregation (`dashboard.service.js`)**:
   - `getDashboard` currently loads all `Class` records with nested `Session` and `Booking` status arrays into JS, plus all `ATTENDED`/`NO_SHOW` bookings from the last 8 weeks.
   - *At 100x*: Move per-class and weekly trend counts into SQL aggregations (`groupBy` or `DATE_TRUNC` raw query) and index `Session(startTime)` and `Session(primaryInstructorId)`.
3. **Unbounded Expired Member Scan (`alerts.service.js`)**:
   - `getMembershipExpiryAlerts` queries all members with `membershipExpiresAt < alertEnd` (including arbitrarily old expired memberships) and filters dismissals in JS.
   - *At 100x*: Add an index on `Member(membershipExpiresAt)`, filter out already-dismissed records in SQL (`none` relation filter), or bound/paginate historical expired alerts.
4. **`Serializable` Transaction Contention (`bookings.service.js`)**:
   - Using PostgreSQL `Serializable` isolation for `createBooking` and `cancelBooking` can increase `P2034` serialization retries when many bookings hit popular sessions concurrently.
   - *At 100x*: Switch to `ReadCommitted` with an explicit row lock on the target session (`SELECT id, capacity FROM "Session" WHERE id = $1 FOR UPDATE`) so concurrency is serialized per session rather than across broader predicate locks.
5. **Text Search & Offset Pagination**:
   - Case-insensitive `contains` filters on `Member`, `User`, and `Session` currently bypass standard B-tree indexes; at 100x, PostgreSQL `pg_trgm` GIN indexes and cursor-based pagination (replacing large `OFFSET` `skip` queries) would keep list endpoints fast.
