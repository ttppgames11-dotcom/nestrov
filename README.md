# Lead Management System (LeadFlow)

A full-stack, role-based **Lead Management System** built with **React.js** (Vite + Hooks + React Router + Bootstrap 5 + Axios), **CodeIgniter 4** REST APIs (with JWT authentication), and **MySQL**.

---

## Folder Structure

```text
.
├── backend/                  # CodeIgniter 4 REST API
│   ├── app/
│   │   ├── Config/           # Routes, CORS, Filters
│   │   ├── Controllers/Api/  # Auth, Dashboard, Leads, Statuses, Users
│   │   ├── Database/
│   │   │   ├── Migrations/   # Schema migration
│   │   │   └── Seeds/        # Initial sample data seeder
│   │   ├── Filters/          # AuthFilter (JWT) & AdminFilter (RBAC)
│   │   ├── Libraries/        # JwtService & AuthContext
│   │   └── Models/           # UserModel, LeadModel, LeadStatusModel, LeadUpdateModel
│   └── .env.example
├── frontend/                 # React.js SPA (Vite)
│   ├── src/
│   │   ├── api/              # Axios client & error extractor
│   │   ├── components/       # Reusable Layout, Forms, Table, Filters, Pagination, Modals
│   │   ├── constants/        # Country codes & status color options
│   │   ├── context/          # AuthContext
│   │   ├── pages/            # Login, Dashboard, Leads, Details/Updates, Import, Users, Statuses
│   │   └── utils/            # Validators & formatters
│   └── .env.example
├── database/
│   └── schema.sql            # Complete MySQL schema + sample seed data
└── README.md
```

---

## Features Implemented

- **Authentication & RBAC (JWT + DB Active Check)**
  - `Admin` and `User` roles enforced on every CodeIgniter 4 API route (`AuthFilter` & `AdminFilter` + controller-level record ownership checks).
  - Deactivated users cannot log in and active tokens of deactivated accounts are rejected immediately.
- **Dashboard**
  - Role-scoped total leads KPI card (`All Leads` for Admin, `My Total Leads` for User).
  - Status-wise lead counts (clickable cards linking directly to filtered lead list).
  - Upcoming follow-ups list (`next_interaction_date >= today`) and recently added/updated leads.
- **Lead Management (Full Editable Module)**
  - Create, View, Edit, and Delete leads obeying role & ownership permissions (`403 Forbidden` if a User attempts to access another user's lead ID directly).
  - `country_code` stored consistently (e.g. `+91`) and `phone` stored as `VARCHAR(30)` text.
  - Duplicate prevention on `(country_code, phone)` across both API validation and database unique constraint.
- **Lead Updates / Follow-up History**
  - Add follow-up updates with `status_id`, `message`, and optional `next_interaction_date` on the Lead Details page.
  - Atomically logs the update with authenticated user + timestamp and updates the lead's current status.
  - History entries are strictly immutable (read-only audit trail; no edit/delete allowed).
- **Search, Filters & Server-Side Pagination**
  - Combined search by lead name or phone number, filter by status (and creator for Admin), clear/reset filters, and server-side pagination (`current_page`, `per_page`, `total_records`, `total_pages`).
- **CSV Import & Export (Admin Only)**
  - Bulk CSV import with header validation, active status lookup, duplicate detection (in-file & against DB), summary metrics, and row-level error details.
  - Downloadable sample CSV template.
  - Filtered CSV export honoring active search and status filters.
- **User Management (Admin Only)**
  - List, search, filter, create, edit users, and activate/deactivate user accounts (with self-lockout protection).
- **Status Management (Admin Only)**
  - Add, edit (name, badge color, sort order), activate/deactivate lead statuses.
  - Protects statuses referenced by existing leads or follow-up history from deletion (returns `409 Conflict` advising deactivation).

---

## Prerequisites

- **PHP** `8.2+` with extensions: `intl`, `mbstring`, `mysqli`, `openssl`, `json`
- **Composer** `2.x`
- **MySQL** `8.0+` (or MariaDB `10.6+`)
- **Node.js** `18+` and **npm** `9+`

---

## Installation & Setup

### 1. Database Setup

Choose **one** of the two setup options below:

#### Option A: Import `database/schema.sql` directly
```sql
SOURCE /path/to/database/schema.sql;
```
Or via MySQL CLI:
```bash
mysql -u root -p < database/schema.sql
```

#### Option B: Create database and run CodeIgniter 4 Migrations + Seeder
1. Create an empty database named `lead_management` in MySQL:
   ```sql
   CREATE DATABASE lead_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Configure `backend/.env` (see step 2 below), then run:
   ```bash
   cd backend
   php spark migrate
   php spark db:seed InitialSeeder
   ```

---

### 2. Backend Setup (CodeIgniter 4)

```bash
cd backend
composer install
```

Copy `.env.example` to `.env` (if not already present) and update your MySQL credentials and JWT secret:
```bash
cp .env.example .env
```

Edit `backend/.env`:
```ini
CI_ENVIRONMENT = development
app.baseURL = 'http://localhost:8080/'

database.default.hostname = 127.0.0.1
database.default.database = lead_management
database.default.username = root
database.default.password = your_mysql_password
database.default.DBDriver = MySQLi
database.default.port = 3306

jwt.secret = 'replace-with-a-strong-secret-key-at-least-32-chars'
jwt.ttl = 86400
```

Start the CodeIgniter 4 API server:
```bash
php spark serve --port=8080
```
The API will be available at `http://localhost:8080/api`.

---

### 3. Frontend Setup (React.js + Vite)

```bash
cd frontend
npm install
```

Ensure `frontend/.env` points to your backend API (defaults to `http://localhost:8080/api`):
```bash
cp .env.example .env
```

Start the development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

To build for production:
```bash
npm run build
```

---

## Sample Login Credentials (Local Testing)

All seeded sample accounts share the password: `Password@123`

| Role  | Name        | Email               | Password       |
|-------|-------------|---------------------|----------------|
| Admin | Admin User  | `admin@example.com` | `Password@123` |
| User  | Alice Sales | `alice@example.com` | `Password@123` |
| User  | Bob Sales   | `bob@example.com`   | `Password@123` |

> **Security Note:** Change sample passwords and `jwt.secret` before deploying to any non-local environment.

---

## API Overview

| Method | Endpoint                      | Access          | Description |
|--------|-------------------------------|-----------------|-------------|
| POST   | `/api/auth/login`             | Public          | Authenticate & receive JWT token |
| GET    | `/api/auth/me`                | Authenticated   | Get current user profile |
| POST   | `/api/auth/logout`            | Authenticated   | Logout |
| PUT    | `/api/auth/password`          | Authenticated   | Change own password |
| GET    | `/api/dashboard`              | Authenticated   | Dashboard KPIs, follow-ups, recent leads |
| GET    | `/api/leads`                  | Scoped          | List leads (paginated, search & status filter) |
| POST   | `/api/leads`                  | Authenticated   | Create lead |
| GET    | `/api/leads/{id}`             | Scoped / Owner  | View lead details & update history |
| PUT    | `/api/leads/{id}`             | Scoped / Owner  | Update lead |
| DELETE | `/api/leads/{id}`             | Scoped / Owner  | Delete lead |
| POST   | `/api/leads/{id}/updates`     | Scoped / Owner  | Add follow-up history entry |
| POST   | `/api/leads/import`           | Admin only      | Import leads from CSV |
| GET    | `/api/leads/export`           | Admin only      | Export filtered leads to CSV |
| GET    | `/api/leads/import-template`  | Admin only      | Download sample import CSV |
| GET    | `/api/statuses`               | Authenticated   | List lead statuses |
| POST   | `/api/statuses`               | Admin only      | Create lead status |
| PUT    | `/api/statuses/{id}`          | Admin only      | Update lead status |
| PATCH  | `/api/statuses/{id}/toggle`   | Admin only      | Activate / deactivate lead status |
| DELETE | `/api/statuses/{id}`          | Admin only      | Delete unreferenced status |
| GET    | `/api/users`                  | Admin only      | List users (paginated + filters) |
| GET    | `/api/users/{id}`             | Admin only      | Get user details |
| POST   | `/api/users`                  | Admin only      | Create user |
| PUT    | `/api/users/{id}`             | Admin only      | Update user |
| PATCH  | `/api/users/{id}/toggle`      | Admin only      | Activate / deactivate user |
