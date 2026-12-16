using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Categories;

public sealed class CategoryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public TransactionType Type { get; set; }
}
