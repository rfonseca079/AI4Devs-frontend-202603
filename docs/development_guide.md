# Development Guide

This guide provides step-by-step instructions for setting up the development environment and running tests for the LTI (Talent Tracking System) ATS application.

## Setup Instructions

### Prerequisites

Ensure you have the following installed:

- **Node.js** (v16 or higher)
- **npm** (v8 or higher)
- **Docker** and **Docker Compose**
- **Git**

### 1. Clone the Repository

```bash
git clone <repository-url>
cd AI4Devs-frontend-202603
```

### 2. Environment Configuration

Create environment files for backend and frontend.

**Backend Environment** (`backend/.env`):

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password
DB_NAME=postgres
DATABASE_URL="postgresql://postgres:password@localhost:5432/postgres"
```

**Frontend Environment** (`frontend/.env`):

```env
REACT_APP_API_URL=http://localhost:3010
```

Adjust values to match your local Docker Compose configuration.

### 3. Database Setup (PostgreSQL with Docker)

From the project root:

```bash
docker-compose up -d
docker-compose ps
```

The PostgreSQL database will be available at:

- **Host**: `localhost`
- **Port**: `5432` (or the value configured in `.env`)

### 4. Backend Setup

```bash
cd backend
npm install
npm run prisma:generate
npx prisma migrate dev
npx ts-node prisma/seed.ts   # optional: seed sample data
npm run dev
```

The backend API runs at **http://localhost:3010**.

### 5. Frontend Setup

```bash
cd frontend
npm install
npm start
```

The frontend application runs at **http://localhost:3000**.

### 6. Cypress Testing (Frontend)

```bash
cd frontend
npm run cypress:open   # interactive
npm run cypress:run    # headless
```

## Testing

### Backend

```bash
cd backend
npm test
```

### Frontend

```bash
cd frontend
npm test
npm run cypress:run
```

## AI-Assisted Development (Cursor)

This project uses the **ai-specs** framework. Key locations:

| Resource | Path |
|----------|------|
| Core rules | `docs/base-standards.mdc` |
| Cursor commands | `.cursor/commands/` |
| Cursor agents | `.cursor/agents/` |
| Implementation plans | `docs/plans/` |
| API spec | `backend/api-spec.yaml` |
| Data model | `backend/ModeloDatos.md` |

Typical workflow:

1. `/enrich-us TICKET-ID` — enrich a user story (optional)
2. `/plan-frontend-ticket TICKET-ID` or `/plan-backend-ticket TICKET-ID` — generate implementation plan
3. `/develop-frontend` or `/develop-backend` — implement following the plan
4. `/commit` — commit and open PR
