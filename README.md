# LetWinInventory

A full-stack inventory management and project planning system built with Angular, Express.js, and PostgreSQL.

## Features

- **Inventory Management**: Track parts, boxes, and storage locations with barcode support
- **Order Management**: Create and manage purchase orders with status tracking
- **Barcode System**: Auto-generated barcodes with category prefixes for physical tracking
- **Project Planning**: Manage projects and tasks with hierarchical organization
- **Google OAuth**: Secure authentication via Google accounts

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Angular 21, Angular Material |
| Backend | Node.js, Express.js |
| Database | PostgreSQL 18 |
| ORM | Sequelize |
| CAD kernel | C++ on OpenCASCADE (OCCT) 8.0 |
| Auth | Google OAuth 2.0, JWT |
| Container | Docker, Docker Compose |

## Prerequisites

- Docker v20.10.11+
- Docker Compose v2.2.1+
- Node.js 22+ and npm (for installing backend dependencies on the host)

## Quick Start

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd letwinventory-public
   ```

2. **Install backend dependencies**
   ```bash
   cd backend && npm install && cd ..
   ```
   The backend container mounts `backend/node_modules` from the host. The frontend
   container installs its own dependencies.

3. **Configure environment**
   ```bash
   cp .env.example .env                          # ports used by docker-compose.yml
   cp .env.development.example .env.development  # backend settings (DB, JWT, OAuth, ...)
   ```
   The backend reads its database settings from `.env.development`
   (`backend/config/config.js`). Set `DB_USERNAME=postgres`: the example's
   `letwinventory_user` role does not exist in a fresh dev Postgres container.

4. **Configure Google OAuth** (optional)

   Edit `.env.development` and add your Google OAuth credentials. The OAuth client
   must allow the callback URL set in `GOOGLE_CALLBACK_URL` (localhost for dev).
   ```
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   ```
   Without OAuth, see [Logging in without Google](#logging-in-without-google).

5. **Start the services**
   ```bash
   docker compose up -d
   ```
   The first start builds the C++ CAD kernel, which takes a while.

6. **Create the database**
   ```bash
   docker exec letwinventory-postgres createdb -U postgres letwinventory
   ```
   To start from a production backup instead of an empty database, skip steps 6–7 and
   follow [Local copy from a backup](#local-copy-from-a-backup).

7. **Run migrations and seeders**
   ```bash
   docker exec letwinventory-backend npx sequelize-cli db:migrate
   docker exec letwinventory-backend npx sequelize-cli db:seed:all
   ```

8. **Access the application**

   Open http://localhost:4200

## Local copy from a backup

Production backups are made by `scripts/backup-db.sh` as `pg_dump -Fc` files named
`letwinventory_YYYYMMDD_HHMMSS.dump`. They are in Postgres's custom format, so restore
them with `pg_restore` (not `psql`).

Uploaded files (images, attachments) are **not** in the database backup. They are stored
on disk in `data/files/` on the server, so copy that folder as well.

1. Do Quick Start steps 1–3.
2. Start Postgres and create an empty database:
   ```bash
   docker compose up -d letwinventory-postgres
   docker exec letwinventory-postgres createdb -U postgres letwinventory
   ```
3. Restore the backup:
   ```bash
   docker exec -i letwinventory-postgres pg_restore -U postgres -d letwinventory \
     --no-owner --no-acl < letwinventory_YYYYMMDD_HHMMSS.dump
   ```
4. Copy the server's `data/files/` into `./data/files/` (mounted at `/data/files` in the
   backend container).
5. Start everything and apply any migrations newer than the backup:
   ```bash
   docker compose up -d
   docker exec letwinventory-backend npx sequelize-cli db:migrate
   ```
   Do **not** run the seeders on a restored database.

To start over, drop and recreate the database:
```bash
docker compose stop letwinventory-backend
docker exec letwinventory-postgres dropdb -U postgres letwinventory
```

### Logging in without Google

Outside production, the backend has a test login that signs in as the user with the given
email (creating it if missing). With a restored backup, use an existing user's email to get
that user's account and permissions:
```bash
curl -s -X POST http://localhost:3000/api/auth/google/test-login \
  -H 'Content-Type: application/json' -d '{"email": "you@example.com"}'
```

## Services

| Service | URL | Description |
|---------|-----|-------------|
| Frontend | http://localhost:4200 | Angular web application |
| Backend API | http://localhost:3000 | Express.js REST API |
| pgAdmin | http://localhost:5050 | Database management (`admin@admin.com` / `root`) |
| PostgreSQL | localhost:5433 | Database server (`postgres` / `postgres`) |
| CAD kernel | internal only | Geometry server used by the backend |

## Project Structure

```
letwinventory-public/
├── backend/              # Express.js API server
│   ├── api/              # Route handlers by feature
│   ├── models/           # Sequelize ORM models
│   ├── migrations/       # Database migrations
│   ├── seeders/          # Initial data seeders
│   ├── middleware/       # Auth & validation middleware
│   └── auth/             # Passport & JWT configuration
├── frontend/             # Angular SPA
│   └── src/app/
│       ├── components/   # UI components
│       ├── services/     # HTTP services
│       ├── guards/       # Route guards
│       └── models/       # TypeScript interfaces
├── cad-kernel-cpp/       # C++ CAD geometry server
├── shared/               # Code shared by backend and frontend
├── scripts/              # Backup, deploy, and data scripts
├── docs/                 # Documentation
└── docker-compose.yml    # Container orchestration
```

## Documentation

- [API Reference](docs/API.md) - REST API endpoints documentation
- [Database Schema](docs/DATABASE.md) - Database models and relationships
- [Architecture](docs/ARCHITECTURE.md) - System architecture overview
- [Development Guide](docs/DEVELOPMENT.md) - Development setup and guidelines
- [Deployment Guide](docs/DEPLOYMENT.md) - Production deployment instructions
- [Proxmox Deployment](docs/PROXMOX-DEPLOYMENT.md) - Deploy on Proxmox server

## Environment Variables

`.env` only sets the ports used by `docker-compose.yml`. Everything else is in
`.env.development` (or `.env.production`).

| Variable | Description | Default |
|----------|-------------|---------|
| `JWT_SECRET` | Secret key for JWT tokens | `Test Secret dev` |
| `BACKEND_PORT` | Backend server port | `3000` |
| `PGADMIN_PORT` | pgAdmin web interface port | `5050` |
| `DB_HOST` | Database host | `letwinventory-postgres` |
| `DB_PORT` | Database port | `5432` |
| `DB_NAME` | Database name | `letwinventory` |
| `DB_USERNAME` | Database username | `postgres` |
| `DB_PASSWORD` | Database password | `postgres` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | - |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | - |

## License

This project is proprietary software.
