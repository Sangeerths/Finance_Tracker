using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Transactions;

public sealed record TransactionWriteDto(
    int Id,
    int AccountId,
    int CategoryId,
    TransactionType Type,
    decimal Amount,
    string Description,
    DateTime OccurredAtUtc);
