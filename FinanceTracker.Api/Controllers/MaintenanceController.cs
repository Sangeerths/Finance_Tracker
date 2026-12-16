using System.Security.Cryptography;
using System.Text;
using Dapper;
using FinanceTracker.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace FinanceTracker.Api.Controllers;

[Route("api/maintenance")]
public sealed class MaintenanceController(PostgresConnectionFactory connections, IConfiguration configuration, ILogger<MaintenanceController> logger) : ApiControllerBase
{
    [AllowAnonymous, EnableRateLimiting("keep-alive"), HttpGet("keep-alive")]
    public async Task<IActionResult> KeepAlive(CancellationToken cancellationToken)
    {
        var expectedKey = configuration["Maintenance:KeepAliveKey"];
        var suppliedKey = Request.Headers["X-KeepAlive-Key"].ToString();
        if (string.IsNullOrWhiteSpace(expectedKey))
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "Keep-alive endpoint is not configured." });

        var expectedBytes = Encoding.UTF8.GetBytes(expectedKey);
        var suppliedBytes = Encoding.UTF8.GetBytes(suppliedKey);
        if (expectedBytes.Length != suppliedBytes.Length || !CryptographicOperations.FixedTimeEquals(expectedBytes, suppliedBytes))
            return Unauthorized();

        try
        {
            await using var db = connections.Create();
            await db.OpenAsync(cancellationToken);
            await db.ExecuteScalarAsync<bool>(new CommandDefinition(DbRoutines.KeepAlive, cancellationToken: cancellationToken));
            return Ok(new { status = "ok", database = "reachable", checkedAtUtc = DateTimeOffset.UtcNow });
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "Supabase keep-alive database request failed.");
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { status = "unavailable" });
        }
    }
}
