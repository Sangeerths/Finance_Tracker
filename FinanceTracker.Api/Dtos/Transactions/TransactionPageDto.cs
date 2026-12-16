namespace FinanceTracker.Api.Dtos.Transactions;

public sealed record TransactionPageDto(
    IReadOnlyList<TransactionDto> Items,
    int Page,
    int PageSize,
    int Total);
