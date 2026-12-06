# Collabze

A community where developers post small project ideas, find peers with the skills they lack, and build together in a shared team space until the project ships.

> Status: in development. See [PROGRESS.md](PROGRESS.md).

## Stack
- **Backend:** Java 21, Spring Boot 4.2, Spring Modulith, PostgreSQL (Neon), Flyway
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query
- **Hosting:** Railway (API), Vercel (web), Neon (database)

## Repository layout
```
backend/    Spring Boot modular monolith
frontend/   React single-page app
docs/       Brief, ADRs, diagrams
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

Locally no email is sent: verification and password-reset emails, with their links, are printed in the backend console.
Uploaded profile pictures are kept in `backend/.data/uploads` (gitignored; change with `STORAGE_DIR`).

## CI
GitHub Actions runs the backend suite on a throwaway Neon branch and the frontend checks on every push and pull request. It needs a repository secret `NEON_API_KEY` and a repository variable `NEON_PROJECT_ID` (optional `NEON_DB_ROLE`, default `neondb_owner`).
