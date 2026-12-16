using System.ComponentModel.DataAnnotations;
using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Transactions;

public sealed record TransactionRequest(
    int AccountId,
    int CategoryId,
    TransactionType Type,
    [Range(typeof(decimal), "0.01", "9999999999999999")] decimal Amount,
    [MaxLength(240)] string Description,
    DateTime OccurredAtUtc);
