# Pocketwise frontend

React, TypeScript, and Vite frontend for the Finance Tracker API. Supabase is used as the managed PostgreSQL database through the .NET API.

## Run locally

1. Configure `ConnectionStrings:FinanceDb` as a private .NET user secret for `FinanceTracker.Api` using the connection string in your Supabase dashboard's **Connect** panel.
2. Run `../FinanceTracker.Api/Data/schema.sql` in the Supabase SQL Editor to create the tables and indexes.
3. Start the API:

   ```powershell
   cd ..\FinanceTracker.Api
   dotnet run
   ```

4. In a second terminal, start the frontend:

   ```powershell
   cd ..\FinanceTracker.Web
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173`.

The frontend calls `http://localhost:5101/api` by default. For a deployed API, set `VITE_API_URL=https://your-api-host/api` in the frontend hosting environment and add the frontend origin to the API's `Cors:Origins` configuration.
