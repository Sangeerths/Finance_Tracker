using Dapper;
using FinanceTracker.Api.Data;
using FinanceTracker.Api.Dtos.Categories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinanceTracker.Api.Controllers;

[Authorize, Route("api/categories")]
public sealed class CategoriesController(PostgresConnectionFactory connections) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List()
    {
        await using var db = connections.Create();
        return Ok(await db.QueryAsync<CategoryDto>(DbRoutines.ListCategories, new { UserId = CurrentUserId }));
    }

    [HttpPost]
    public async Task<IActionResult> Create(CategoryRequest request)
    {
        await using var db = connections.Create();
        try
        {
            var name = request.Name.Trim();
            var id = await db.ExecuteScalarAsync<int>(DbRoutines.CreateCategory, new { UserId = CurrentUserId, Name = name, Type = request.Type.ToString() });
            return CreatedAtAction(nameof(List), new { id }, new CategoryDto { Id = id, Name = name, Type = request.Type });
        }
        catch (Npgsql.PostgresException ex) when (ex.SqlState == Npgsql.PostgresErrorCodes.UniqueViolation)
        {
            return Conflict(new { message = "A category with this name and type already exists." });
        }
    }
}
