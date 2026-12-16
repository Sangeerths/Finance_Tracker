using System.ComponentModel.DataAnnotations;
using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Accounts;

public sealed record AccountRequest(
    [Required, MaxLength(80)] string Name,
    AccountType Type,
    [Required, StringLength(3, MinimumLength = 3)] string Currency,
    decimal OpeningBalance = 0);
