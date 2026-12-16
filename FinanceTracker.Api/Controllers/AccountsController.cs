using Dapper;
using FinanceTracker.Api.Data;
using FinanceTracker.Api.Dtos.Accounts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinanceTracker.Api.Controllers;

[Authorize, Route("api/accounts")]
public sealed class AccountsController(PostgresConnectionFactory connections) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List()
    {
        await using var db = connections.Create();
        return Ok(await db.QueryAsync<AccountDto>(DbRoutines.ListAccounts, new { UserId = CurrentUserId }));
    }

    [HttpPost]
    public async Task<IActionResult> Create(AccountRequest request)
    {
        await using var db = connections.Create();
        var name = request.Name.Trim();
        var currency = request.Currency.ToUpperInvariant();
        var id = await db.ExecuteScalarAsync<int>(DbRoutines.CreateAccount, new { UserId = CurrentUserId, Name = name, Type = request.Type.ToString(), Currency = currency, request.OpeningBalance });
        return CreatedAtAction(nameof(List), new { id }, new AccountDto { Id = id, Name = name, Type = request.Type, Currency = currency, OpeningBalance = request.OpeningBalance, Balance = request.OpeningBalance });
    }
}
