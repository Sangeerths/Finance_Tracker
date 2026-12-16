using System.ComponentModel.DataAnnotations;
using FinanceTracker.Api.Models;

namespace FinanceTracker.Api.Dtos.Categories;

public sealed record CategoryRequest(
    [Required, MaxLength(60)] string Name,
    TransactionType Type);
