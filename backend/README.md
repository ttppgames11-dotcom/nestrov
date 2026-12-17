# Lead Management System — CodeIgniter 4 REST API

REST API backend for the Lead Management System & CRM (React.js + CodeIgniter 4 + MySQL). For full-stack setup instructions, sample login accounts, and frontend configuration, see [the root README](../README.md).

## Requirements

- PHP 8.2+ (`intl`, `mbstring`, `mysqli`, `openssl`, `json`, `zip`, `xml`, `dom`, `gd`)
- Composer 2.x
- MySQL 8.0+ or MariaDB 10.6+

## Local Setup

1. Install PHP dependencies:
   ```bash
   composer install
   ```
2. Create environment file from template and configure local MySQL + `jwt.secret`:
   ```bash
   cp .env.example .env
   ```
3. Load schema and sample data from `../database/schema.sql` (or run migrations & seeder):
   ```bash
   php spark migrate
   php spark db:seed InitialSeeder
   ```
4. Start the API server:
   ```bash
   php spark serve --port=8080
   ```

## Key Modules

- `app/Controllers/Api/AuthController.php` — JWT login, profile, logout, password change
- `app/Controllers/Api/DashboardController.php` — Role-scoped dashboard KPIs, breakdowns, trend & recent activity
- `app/Controllers/Api/LeadController.php` — Scoped CRUD, bulk actions, immutable follow-up logs, CSV/Excel import & export
- `app/Controllers/Api/FollowUpController.php` — Scoped follow-up queue (`all`, `overdue`, `today`, `upcoming`)
- `app/Controllers/Api/StatusController.php` — Lead status management (Admin CRUD + reference check on delete)
- `app/Controllers/Api/UserController.php` — Admin-only user management (create, edit, activate/deactivate)
- `app/Filters/AuthFilter.php` & `app/Filters/AdminFilter.php` — JWT validation & role enforcement
