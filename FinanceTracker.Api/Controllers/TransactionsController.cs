using Dapper;
using FinanceTracker.Api.Data;
using FinanceTracker.Api.Dtos.Transactions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinanceTracker.Api.Controllers;

[Authorize, Route("api/transactions")]
public sealed class TransactionsController(PostgresConnectionFactory connections) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] int? categoryId,
        [FromQuery] int? accountId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        if (from.HasValue && to.HasValue && from > to) return BadRequest(new { message = "from must be before or equal to to." });
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var parameters = new
        {
            UserId = CurrentUserId,
            From = from,
            To = to,
            CategoryId = categoryId,
            AccountId = accountId,
            PageSize = pageSize,
            Offset = ((long)page - 1) * pageSize
        };

        await using var db = connections.Create();
        var total = await db.ExecuteScalarAsync<int>(DbRoutines.CountTransactions, parameters);
        var items = (await db.QueryAsync<TransactionDto>(DbRoutines.ListTransactions, parameters)).AsList();
        return Ok(new TransactionPageDto(items, page, pageSize, total));
    }

    [HttpPost]
    public async Task<IActionResult> Create(TransactionRequest request)
    {
        await using var db = connections.Create();
        var result = await SaveAsync(db, request, CurrentUserId);
        if (result.Error is not null) return BadRequest(new { message = result.Error });

        var response = ToWriteDto(result.Id!.Value, request, result.OccurredAtUtc);
        return CreatedAtAction(nameof(List), new { id = response.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, TransactionRequest request)
    {
        await using var db = connections.Create();
        var result = await SaveAsync(db, request, CurrentUserId, id);
        if (result.Error == "NOT_FOUND") return NotFound();
        if (result.Error is not null) return BadRequest(new { message = result.Error });
        return Ok(ToWriteDto(id, request, result.OccurredAtUtc));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await using var db = connections.Create();
        var deletedId = await db.ExecuteScalarAsync<int?>(DbRoutines.DeleteTransaction, new { Id = id, UserId = CurrentUserId });
        return deletedId is null ? NotFound() : NoContent();
    }

    private static async Task<(int? Id, string? Error, DateTime OccurredAtUtc)> SaveAsync(
        Npgsql.NpgsqlConnection db, TransactionRequest request, int userId, int? id = null)
    {
        var valid = await db.ExecuteScalarAsync<bool>(DbRoutines.IsTransactionInputValid, new
        {
            UserId = userId,
            request.AccountId,
            request.CategoryId,
            Type = request.Type.ToString()
        });
        if (!valid) return (null, "Choose an account and a matching category that belong to your profile.", default);

        var occurredAt = request.OccurredAtUtc.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(request.OccurredAtUtc, DateTimeKind.Utc)
            : request.OccurredAtUtc.ToUniversalTime();
        var values = new
        {
            UserId = userId,
            request.AccountId,
            request.CategoryId,
            Type = request.Type.ToString(),
            request.Amount,
            Description = request.Description?.Trim() ?? string.Empty,
            OccurredAtUtc = occurredAt
        };

        if (id.HasValue)
        {
            var changedId = await db.ExecuteScalarAsync<int?>(DbRoutines.UpdateTransaction, new
            {
                Id = id.Value,
                values.UserId,
                values.AccountId,
                values.CategoryId,
                values.Type,
                values.Amount,
                values.Description,
                values.OccurredAtUtc
            });
            return changedId is null ? (null, "NOT_FOUND", occurredAt) : (changedId, null, occurredAt);
        }

        var newId = await db.ExecuteScalarAsync<int>(DbRoutines.CreateTransaction, new
        {
            values.UserId,
            values.AccountId,
            values.CategoryId,
            values.Type,
            values.Amount,
            values.Description,
            values.OccurredAtUtc
        });
        return (newId, null, occurredAt);
    }

    private static TransactionWriteDto ToWriteDto(int id, TransactionRequest request, DateTime occurredAtUtc) =>
        new(id, request.AccountId, request.CategoryId, request.Type, request.Amount,
            request.Description?.Trim() ?? string.Empty, occurredAtUtc);
}
