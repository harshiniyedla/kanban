# Kanban Task Manager

Kanban Task Manager is a React/Vite frontend with a Node.js/Express API, PostgreSQL persistence through Prisma, JWT authentication, and Socket.IO workspace updates.

## Requirements

- Node.js 22 or later and npm
- Docker Desktop with Docker Compose (recommended for PostgreSQL and API)

## Start the full stack with Docker

From the project root:

```powershell
docker compose up --build
```

Compose starts PostgreSQL, waits for its health check, applies Prisma migrations, and starts the API. The Compose credentials are for local development only. Set `POSTGRES_PASSWORD` and `JWT_SECRET` to strong private values before using a non-local environment.

In another terminal, start the frontend:

```powershell
npm install
npm run dev
```

The local URLs are:

- Frontend: http://localhost:5173
- API: http://localhost:4000/api
- API health: http://localhost:4000/api/health/ready
- Swagger UI: http://localhost:4000/api/docs
- OpenAPI JSON: http://localhost:4000/api/openapi.json

### Remote code-server preview

When serving through code-server's port proxy, set `VITE_BASE_PATH` to the forwarded port path. For example, to use port 5175 in the remote terminal:

```bash
VITE_BASE_PATH=/proxy/5175/ npm run dev -- --host 0.0.0.0 --port 5175 --strictPort --bypass-lock
```

Open the forwarded port 5175 from the Ports tab and use its normal preview URL ending in `/proxy/5175/`. Do not append the `VITE_BASE_PATH` a second time. If you choose a different port, use that same port in both `VITE_BASE_PATH` and the Vite command.

## Run the local Windows PostgreSQL setup

The local development setup uses PostgreSQL 17 on port `5433`, with its data kept outside the project under the current Windows user's local application data directory. The database and ignored `server/.env` have been initialized on this machine. Start PostgreSQL, generate Prisma Client, apply migrations, and launch the API and frontend with:

```powershell
npm run dev:local
```

To stop the local PostgreSQL cluster without deleting its data:

```powershell
npm run db:stop-local
```

For other machines, copy `server/.env.example` to `server/.env`, configure a PostgreSQL database and a private JWT secret, then run `npm run db:generate`, `npm run db:deploy`, and `npm run dev:all`. Set `VITE_API_BASE_URL` in the root `.env` only when the API is not at `http://localhost:4000/api`.

## Common commands

From the project root:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Frontend development server |
| `npm run api:dev` | Backend development server |
| `npm run dev:all` | Run frontend and backend together (database must be available) |
| `npm run dev:local` | Start local PostgreSQL, apply migrations, and run API plus frontend |
| `npm run build` | Frontend production build |
| `npm run build:all` | Frontend build and Prisma client generation |
| `npm run lint` | Frontend lint |
| `npm test` | Root Vitest tests |
| `npm run api:test` | Backend Vitest/Supertest tests |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply committed migrations |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:start-local` / `npm run db:stop-local` | Start or stop the local Windows PostgreSQL cluster |

`npm run db:deploy` runs automatically in the API container on startup. The initial schema is in `server/prisma/schema.prisma` and its committed migration is in `server/prisma/migrations/`.

## API overview

All REST routes are under `/api`.

| Area | Routes |
| --- | --- |
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Profile | `PUT /auth/me`, `PUT /auth/me/password`, `PUT /auth/me/preferences` |
| Workspaces | `GET/POST /workspaces`, `GET/PUT/DELETE /workspaces/:workspaceId` |
| Members | `GET /workspaces/:workspaceId/members`, `POST /workspaces/:workspaceId/invitations`, `PUT /workspaces/:workspaceId/members/:memberId/role`, `DELETE /workspaces/:workspaceId/members/:memberId` |
| Tasks | `GET/POST /workspaces/:workspaceId/tasks`, `GET/PUT/PATCH/DELETE /tasks/:taskId` |
| Subtasks | `POST /tasks/:taskId/subtasks`, `PUT/DELETE /subtasks/:subtaskId` |
| Comments | `POST /tasks/:taskId/comments`, `PUT/DELETE /comments/:commentId` |
| Dashboard/analytics | `GET /workspaces/:workspaceId/dashboard`, `GET /workspaces/:workspaceId/analytics` |
| Activity/notifications | `GET /workspaces/:workspaceId/activity`, `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:notificationId/read` |
| Invitations | `POST /workspaces/invitations/accept` |

Protected routes use `Authorization: Bearer <access-token>`. Workspace and task data is scoped to an authenticated workspace member. Workspace Admin and Member permissions are enforced by the API. Task ordering updates use PostgreSQL transactions, serializable isolation, and workspace/status advisory locks.

## Realtime events

Socket.IO authenticates with `auth: { token }`. A connected client must emit `workspace:join` with a workspace UUID; the server verifies membership before joining `workspace:<id>`. Authorized rooms receive:

- `task_created`
- `task_updated`
- `task_deleted`

Each event carries an id, workspace id, actor id, task id, task title, task data where applicable, and occurrence time. Clients should deduplicate by event id. Events update connected clients only; persisted task/activity data remains in PostgreSQL.

## Security and deployment notes

- Never commit `.env` files or reuse the local Compose defaults in a deployed environment.
- Passwords are hashed with bcrypt. Password hashes are not included in API responses.
- JWTs are sent as bearer tokens and stored in browser session storage by default; “Remember me” stores the token in local storage and therefore requires additional XSS precautions in a production deployment.
- Workspace checks are server-side. The React UI mirrors permissions for presentation only.
- Invitation links are generated for sharing; SMTP/email delivery is not configured.
- The logout route is stateless: the browser discards its token, while an already copied access token remains valid until its short expiry.
- Real email delivery, password reset, refresh tokens, and production secret management require deployment-specific configuration.
