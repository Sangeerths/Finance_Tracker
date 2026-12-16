namespace FinanceTracker.Api.Dtos.Dashboard;

public sealed class CurrencyBalanceDto
{
    public string Currency { get; set; } = "";
    public decimal Total { get; set; }
}
