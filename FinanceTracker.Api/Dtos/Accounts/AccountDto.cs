using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Accounts;

public sealed class AccountDto
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public AccountType Type { get; set; }
    public string Currency { get; set; } = "";
    public decimal OpeningBalance { get; set; }
    public decimal Balance { get; set; }
}
