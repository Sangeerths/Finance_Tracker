namespace FinanceTracker.Api.Dtos.Dashboard;

public sealed record DashboardSummaryDto(
    int Year,
    int Month,
    decimal Income,
    decimal Expenses,
    decimal Net,
    IReadOnlyList<CurrencyBalanceDto> Balances);
