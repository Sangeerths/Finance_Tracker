using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Transactions;

public sealed class TransactionDto
{
    public int Id { get; set; }
    public int AccountId { get; set; }
    public string Account { get; set; } = "";
    public int CategoryId { get; set; }
    public string Category { get; set; } = "";
    public TransactionType Type { get; set; }
    public decimal Amount { get; set; }
    public string Description { get; set; } = "";
    public DateTime OccurredAtUtc { get; set; }
}
