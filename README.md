# Lead Management System

A full-stack Lead Management System built with React.js (Vite, Hooks, React Router, Bootstrap 5, Axios), CodeIgniter 4 REST APIs, and MySQL.

## Prerequisites

- PHP 8.2+ (`intl`, `mbstring`, `mysqli`, `openssl`, `json` extensions enabled)
- Composer 2.x
- MySQL 8.0+ or MariaDB 10.6+
- Node.js 18+ and npm

## Project Layout

- `backend/` — CodeIgniter 4 REST API (JWT auth, role/ownership access control, leads CRUD, follow-up history, CSV import/export, user and status management)
- `frontend/` — React.js single-page app
- `database/schema.sql` — MySQL schema and sample data

## Setup

### 1. Database

Import `database/schema.sql` into MySQL:

```bash
mysql -u root -p < database/schema.sql
```

Alternatively, create an empty `lead_management` database and run the CodeIgniter 4 migrations and seeder after configuring `backend/.env`:

```bash
cd backend
php spark migrate
php spark db:seed InitialSeeder
```

### 2. Backend

```bash
cd backend
composer install
cp .env.example .env
```

Update `backend/.env` with your local MySQL credentials and a `jwt.secret`:

```ini
CI_ENVIRONMENT = development
app.baseURL = 'http://localhost:8080/'

database.default.hostname = 127.0.0.1
database.default.database = lead_management
database.default.username = root
database.default.password = your_mysql_password
database.default.DBDriver = MySQLi
database.default.port = 3306

jwt.secret = 'replace-with-a-random-secret-at-least-32-chars'
jwt.ttl = 86400
```

Start the API server:

```bash
php spark serve --port=8080
```

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

For production builds:

```bash
npm run build
```

## Sample Accounts (Local Testing)

Password for all seeded accounts: `Password@123`

| Role  | Name         | Email               | Password       |
|-------|--------------|---------------------|----------------|
| Admin | Admin        | `admin@example.com` | `Password@123` |
| User  | Alice Carter | `alice@example.com` | `Password@123` |
| User  | Bob Jenkins  | `bob@example.com`   | `Password@123` |

## Role Permissions

- **Admin:** Full access to all leads, follow-up updates, CSV import/export, user management, and lead status management.
- **User:** Can create leads and view, edit, delete, and add follow-up updates only on leads they created. All ownership and role checks are enforced on every CodeIgniter 4 API endpoint.

## API Endpoints

| Method | Path | Access | Purpose |
|--------|------|--------|---------|
| POST | `/api/auth/login` | Public | Sign in and return JWT token |
| GET | `/api/auth/me` | Authenticated | Current user profile |
| POST | `/api/auth/logout` | Authenticated | Log out |
| PUT | `/api/auth/password` | Authenticated | Update own password |
| GET | `/api/dashboard` | Scoped | Totals, status breakdown, upcoming follow-ups, recent leads |
| GET | `/api/leads` | Scoped | Paginated leads with search and status filter |
| POST | `/api/leads` | Authenticated | Create lead |
| GET | `/api/leads/{id}` | Scoped / Owner | Lead details and follow-up history |
| PUT | `/api/leads/{id}` | Scoped / Owner | Update lead |
| PATCH | `/api/leads/{id}/status` | Scoped / Owner | Change lead status stage |
| DELETE | `/api/leads/{id}` | Scoped / Owner | Delete lead |
| POST | `/api/leads/{id}/updates` | Scoped / Owner | Add immutable follow-up entry |
| POST | `/api/leads/import` | Admin | Import leads from CSV with row-level error report |
| GET | `/api/leads/export` | Admin | Export filtered leads to CSV |
| GET | `/api/leads/import-template` | Admin | Download sample CSV template |
| GET | `/api/statuses` | Authenticated | List statuses (active-only for regular users) |
| POST | `/api/statuses` | Admin | Create status |
| PUT | `/api/statuses/{id}` | Admin | Update status |
| PATCH | `/api/statuses/{id}/toggle` | Admin | Activate or deactivate status |
| DELETE | `/api/statuses/{id}` | Admin | Delete unreferenced status |
| GET | `/api/users` | Admin | List users with filters and pagination |
| GET | `/api/users/{id}` | Admin | User details |
| POST | `/api/users` | Admin | Create user |
| PUT | `/api/users/{id}` | Admin | Update user |
| PATCH | `/api/users/{id}/toggle` | Admin | Activate or deactivate user |
