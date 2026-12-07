# Collabze

A community where developers post small project ideas, find peers with the skills they lack, and build together in a shared team space until the project ships.

> Status: MVP feature-complete; deployment in progress.

## What it does
1. **Post** an idea: a public pitch, members-only details, the roles you need (with skills and places), and the time you expect each week.
2. **Discover** ideas with full-text search and filters by skill, stage and hours.
3. **Apply** to a role with a short note. The owner accepts or declines.
4. **Form a team** automatically on the first acceptance.
5. **Build** together: real-time team chat with unread counts, a drag-and-drop task board with live updates, and an activity log.
6. **Ship**: mark the project shipped, and every member gets credit on their profile.

There are also live notifications and member profiles with skills, availability and links. Safety covers reports on ideas, members and messages, private blocks, and rate limits on every write that could be flooded.

## Proof
These are integration tests against real Postgres (a Neon branch), not mocks:

| Claim | Test |
|---|---|
| 50 parallel accepts on a one-place role → exactly one member | `ApplicationTeamTests.fiftyParallelAcceptsOnAOnePlaceRoleLetExactlyOnePersonIn` |
| 100 parallel task creations → 100 unique task numbers | `TaskTests.hundredParallelCreationsGetHundredUniqueNumbers` |
| A stale task edit or move → 409 `stale_version` | `TaskTests.aStaleUpdateOrMoveIsRejectedWith409` |
| Outsiders get 404 on every team endpoint and cannot subscribe to team topics | `ApplicationTeamTests.outsidersGetNotFoundForEverythingPrivate`, `ChatTests.outsidersCannotReadOrWrite`, `TaskTests.membersAddTasksWithConsecutiveNumbersAndOutsidersGet404`, `RealtimeTests.outsidersCannotSubscribeToATeam` |
| A reused refresh token revokes the whole token family | `AuthFlowTests.reusingARotatedTokenRevokesTheWholeFamily` |
| Parallel refreshes of one token → exactly one successor | `RefreshRotationConcurrencyTests` |
| Module boundaries hold (no cycles, no access to internals) | `ModularityTests` |

## Stack
- **Backend:** Java 21, Spring Boot 4.2, Spring Modulith, PostgreSQL (Neon), Flyway
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query
- **Hosting:** Vercel (web), Neon (database)

## Repository layout
```
backend/    Spring Boot modular monolith
frontend/   React single-page app
```

## Running locally
Needs JDK 21, Node 26 LTS and a free [Neon](https://neon.tech) project with `dev` and `test` branches. No Docker, no local Postgres.

**Backend** (http://localhost:8080, Swagger at `/swagger-ui.html`)
```bash
cd backend
cp .env.example .env     # fill in Neon dev/test details and a JWT_SECRET (openssl rand -base64 32)
./mvnw spring-boot:run   # dev profile by default
./mvnw verify            # tests run against the Neon test branch (it is wiped on each run)
```

**Frontend** (http://localhost:5173, proxies `/api` and `/ws` to the backend)
```bash
cd frontend
npm install
npm run dev
npm run typecheck && npm run lint && npm test && npm run build
```
The style guide lives at http://localhost:5173/design (development builds only).

In development the backend seeds a demo on first start: use **Try the demo account** on the sign-in page to look around a team with chat, a board and sample members.

Locally no email is sent: verification and password-reset emails, with their links, are printed in the backend console.
Uploaded profile pictures are kept in `backend/.data/uploads` (gitignored; change with `STORAGE_DIR`).

## CI
GitHub Actions runs the backend suite on a throwaway Neon branch and the frontend checks on every push and pull request. It needs a repository secret `NEON_API_KEY` and a repository variable `NEON_PROJECT_ID` (optional `NEON_DB_ROLE`, default `neondb_owner`).
