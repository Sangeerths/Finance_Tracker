using Dapper;
using FinanceTracker.Api.Data;
using FinanceTracker.Api.Dtos.Dashboard;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinanceTracker.Api.Controllers;

[Authorize, Route("api/dashboard")]
public sealed class DashboardController(PostgresConnectionFactory connections) : ApiControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] int? year, [FromQuery] int? month)
    {
        var now = DateTime.UtcNow;
        var y = year ?? now.Year; var m = month ?? now.Month;
        if (m is < 1 or > 12 || y is < 2000 or > 9998) return BadRequest(new { message = "Provide a valid month (1–12) and year." });
        var start = new DateTime(y, m, 1, 0, 0, 0, DateTimeKind.Utc); var end = start.AddMonths(1);
        await using var db = connections.Create();
        var parameters = new { UserId = CurrentUserId, Start = start, End = end };
        var totals = await db.QuerySingleAsync<MonthlyTotalsDto>(DbRoutines.GetMonthlyTotals, parameters);
        var balances = (await db.QueryAsync<CurrencyBalanceDto>(DbRoutines.GetCurrencyBalances, new { UserId = CurrentUserId })).AsList();
        return Ok(new DashboardSummaryDto(y, m, totals.Income, totals.Expenses, totals.Income - totals.Expenses, balances));
    }
}
