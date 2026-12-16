<div align="center">

# Pocketwise

### Personal finance, at your pace.

Track accounts, record income and expenses, and review your monthly cash flow in one place.

[![Live app](https://img.shields.io/badge/Live%20app-finance--tracker--eight--blue.vercel.app-1d6c68?style=flat-square)](https://finance-tracker-eight-blue.vercel.app)
[![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?style=flat-square&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)

</div>

---

Pocketwise is a full-stack finance tracker built with React and ASP.NET Core. It keeps account and transaction data in Supabase Postgres, accessed through a .NET API using Dapper and PostgreSQL functions.

## What it does

- Track checking, savings, cash, credit card, investment, and other accounts.
- Record income and expenses with a category, account, date, and optional note.
- Review monthly income, expenses, net cash flow, and balances by currency.
- Search, filter, and paginate transaction history.
- Create personal income and expense categories.
- Use a responsive interface with a dark dashboard, animated transitions, and interactive charts.

New accounts start empty. Add an account and transactions to populate the dashboard. Income and expense totals follow the selected month.

## Built with

| Area | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, Recharts, Framer Motion, Lucide |
| API | ASP.NET Core 10, C#, Dapper, Npgsql |
| Database | Supabase Postgres, SQL functions |
| Authentication | Signed JWT bearer tokens |
| Hosting | Vercel (frontend), Render (API) |

## Architecture

```mermaid
flowchart LR
    Browser[React + TypeScript on Vercel] -->|HTTPS and JWT bearer| API[ASP.NET Core 10 API on Render]
    API -->|Dapper| Functions[PostgreSQL functions]
    Functions --> DB[(Supabase Postgres)]
```

The browser talks only to the API. Database credentials stay on the server and are never included in the frontend bundle.

## Run locally

### Requirements

- .NET 10 SDK
- Node.js and npm
- A Supabase Postgres project

### 1. Create the database objects

In the Supabase Dashboard, open **SQL Editor** and run these scripts in order:

1. [`FinanceTracker.Api/Data/schema.sql`](FinanceTracker.Api/Data/schema.sql)
2. [`FinanceTracker.Api/Data/database-routines.sql`](FinanceTracker.Api/Data/database-routines.sql)

The API uses the functions from `database-routines.sql` for reads and writes.

### 2. Configure the API

From the repository root, store your local settings with .NET User Secrets:

```powershell
cd FinanceTracker.Api
dotnet user-secrets set "ConnectionStrings:FinanceDb" "Host=<pooler-host>;Port=<port>;Database=postgres;Username=<pooler-user>;Password=<database-password>;SSL Mode=Require"
dotnet user-secrets set "Jwt:Key" "<random-secret-at-least-32-bytes>"
dotnet user-secrets set "Jwt:Issuer" "FinanceTracker.Api"
dotnet user-secrets set "Jwt:Audience" "FinanceTracker.Client"
```

Use the connection details shown in Supabase **Connect**. The development CORS origin is already set to `http://localhost:5173`.

### 3. Start the API

```powershell
dotnet run --launch-profile FinanceTracker.Api
```

The API listens at `http://localhost:5101`. In Development, Swagger is at [http://localhost:5101/swagger](http://localhost:5101/swagger).

### 4. Start the frontend

In another terminal:

```powershell
cd FinanceTracker.Web
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). By default, the frontend calls `http://localhost:5101/api`. Override that with `VITE_API_URL` when pointing the frontend at another API.

## API overview

Protected routes expect `Authorization: Bearer <token>`. Registration and login are public.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account and receive a JWT |
| `POST` | `/api/auth/login` | Sign in and receive a JWT |
| `GET`, `POST` | `/api/accounts` | List or create accounts |
| `GET`, `POST` | `/api/categories` | List or create categories |
| `GET` | `/api/transactions` | List transactions; supports paging, date, account, and category filters |
| `POST` | `/api/transactions` | Create a transaction |
| `PUT` | `/api/transactions/{id}` | Update a transaction |
| `DELETE` | `/api/transactions/{id}` | Delete a transaction |
| `GET` | `/api/dashboard/summary?year=2026&month=12` | Get monthly totals and account balances |
| `GET` | `/api/maintenance/keep-alive` | Database check protected by the `X-KeepAlive-Key` header |

Amounts use decimal currency values. Transaction dates are stored and returned in UTC.

## Deployments

- **Frontend:** [finance-tracker-eight-blue.vercel.app](https://finance-tracker-eight-blue.vercel.app)
- **API:** [finance-tracker-529h.onrender.com](https://finance-tracker-529h.onrender.com)
- **Source:** [Sangeerths/Finance_Tracker](https://github.com/Sangeerths/Finance_Tracker)

### Vercel

Import the repository and set the project root to `FinanceTracker.Web`.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `VITE_API_URL=https://finance-tracker-529h.onrender.com/api` |

### Render

Create a Docker Web Service from the repository's `main` branch. Leave the root directory blank and use the root [`Dockerfile`](Dockerfile).

Set these values in the Render service environment. Use private values for all secrets:

| Variable | Value |
| --- | --- |
| `ConnectionStrings__FinanceDb` | Supabase Postgres connection string |
| `Jwt__Key` | Random signing key, at least 32 bytes |
| `Jwt__Issuer` | `FinanceTracker.Api` |
| `Jwt__Audience` | `FinanceTracker.Client` |
| `Cors__Origins__0` | `https://finance-tracker-eight-blue.vercel.app` |
| `Maintenance__KeepAliveKey` | Separate random secret for the scheduled database check |

Render supplies the `PORT` value used by the Docker container. After changing environment variables, redeploy the service.

## Security notes

- Private API routes require a signed JWT with validated issuer, audience, signature, and expiration. Tokens expire after one hour.
- The frontend keeps its bearer token in tab-scoped `sessionStorage`; authentication cookies are not used.
- API requests are rate-limited: 180 requests per minute globally, 5 login attempts per minute, and 3 registrations per 15 minutes per client IP.
- Keep the Supabase connection string, JWT signing key, and maintenance key in private host settings or local User Secrets. Do not commit them or add them to Vercel.
- Only the public API base URL belongs in Vercel's `VITE_API_URL`; Vite embeds `VITE_` values in the browser bundle.

## Supabase Free project keep-alive

The repository includes [`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml), scheduled daily at 07:17 UTC. Configure `Maintenance__KeepAliveKey` on Render and add these GitHub Actions repository secrets:

- `FINANCE_KEEPALIVE_URL` — `https://finance-tracker-529h.onrender.com/api/maintenance/keep-alive`
- `FINANCE_KEEPALIVE_KEY` — the same secret value configured on Render

The workflow can also be run manually from GitHub Actions. Supabase may pause Free projects after a week of low activity; daily requests can help, but do not guarantee that a project will stay active.

## Visual Studio

Open [`FinanceTracker.slnx`](FinanceTracker.slnx) in Visual Studio 2022 with the .NET 10 SDK installed. The solution contains the API project; run the React frontend separately with Vite.
