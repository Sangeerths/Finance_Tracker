# Finance Tracker API

ASP.NET Core 10 Web API using Dapper and PostgreSQL. The database provider is configured outside the source code, so the API can connect to any compatible PostgreSQL host.

## Connect locally

1. In your PostgreSQL provider's dashboard, copy a connection string that is reachable from your API host. Use an IPv4-compatible pooler when the host cannot connect over IPv6.
2. For local Visual Studio development, put the connection string in `appsettings.Development.json`. This file is ignored by Git. For a fresh checkout, create it with this shape and replace the placeholders with values from your PostgreSQL provider:

   ```json
   {
     "ConnectionStrings": {
       "FinanceDb": "Host=...;Port=...;Database=...;Username=...;Password=...;SSL Mode=Require"
     }
   }
   ```

   Keep this file private. Alternatively, use the configured .NET user secrets store or set `ConnectionStrings__FinanceDb` in the API host's private environment variables. Do not put the database password in the React app or shared `appsettings.json`.

3. In your database's SQL editor, run `Data/schema.sql` to create the tables and indexes, then run `Data/database-routines.sql` to create the PostgreSQL functions used by the API. Run the routines script again whenever it is updated; it uses `CREATE OR REPLACE FUNCTION`.
4. Start the API:

   ```powershell
   dotnet run
   ```

   In Development, Swagger is available at `/swagger`.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET|POST /api/accounts`
- `GET|POST /api/categories`
- `GET|POST|PUT /api/transactions` (`from`, `to`, `categoryId`, `accountId`, `page`, `pageSize` filters on GET)
- `DELETE /api/transactions/{id}`
- `GET /api/dashboard/summary?year=2026&month=12`

Use the returned bearer token as `Authorization: Bearer <token>` for protected routes. Request and response amounts are decimal currency units with two fractional digits. Dates are UTC; the `to` transaction filter is exclusive.

## Authentication and request limits

All API controllers require a signed JWT by default; registration and login are explicitly anonymous. The API validates the signing key, issuer, audience, signature, and expiration. Access tokens expire after one hour. The React client keeps the bearer token in tab-scoped `sessionStorage`, sends it in the `Authorization` header, clears older persistent tokens, and signs out on an unauthorized response. The API does not use authentication cookies.

Requests are rate-limited by client IP: 180 requests per minute globally, 5 login attempts per minute, and 3 registrations per 15 minutes. Limits are configurable in `RateLimiting` in `appsettings.json`; excess requests return HTTP 429 and a `Retry-After` header.

## Database keep-alive

The API exposes `GET /api/maintenance/keep-alive`, which runs the `ft_keepalive()` PostgreSQL function and requires the `X-KeepAlive-Key` header. Configure a long random key as `Maintenance__KeepAliveKey` on the API host. Apply the updated `Data/database-routines.sql` in your database's SQL editor. An external scheduler can call this endpoint to perform a small database query on a schedule.

The GitHub Actions keep-alive workflow calls the endpoint daily at 07:17 UTC. Add these repository secrets:

- `FINANCE_KEEPALIVE_URL`: full deployed URL, such as `https://api.example.com/api/maintenance/keep-alive`
- `FINANCE_KEEPALIVE_KEY`: the same value configured as `Maintenance__KeepAliveKey`

The workflow can also be run manually from the GitHub Actions tab. A provider may have its own inactivity policy; scheduled requests are not a guarantee against service pauses.

## Configuration

The local `appsettings.Development.json` contains development-only database and JWT settings and is ignored by Git. For deployment, set `ConnectionStrings__FinanceDb`, `Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience`, `Maintenance__KeepAliveKey`, and optionally `Cors__Origins` as private environment variables. Never commit database credentials or production keys. The React app calls only this API and does not need database credentials.

`FinanceTracker.slnx` at the repository root opens the .NET 10 API in Visual Studio. The API uses Dapper to call PostgreSQL functions; PostgreSQL functions are used here because they can return rows directly to Dapper.
