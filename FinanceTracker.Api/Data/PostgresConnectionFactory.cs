using Npgsql;

namespace FinanceTracker.Api.Data;

public sealed class PostgresConnectionFactory(IConfiguration configuration)
{
    private readonly string _connectionString = configuration.GetConnectionString("FinanceDb")
        ?? throw new InvalidOperationException("ConnectionStrings:FinanceDb must be configured with the Supabase PostgreSQL connection string.");

    public NpgsqlConnection Create() => new(_connectionString);
}
