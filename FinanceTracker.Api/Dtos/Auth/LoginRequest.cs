using System.ComponentModel.DataAnnotations;

namespace FinanceTracker.Api.Dtos.Auth;

public sealed record LoginRequest(
    [Required, EmailAddress, MaxLength(256)] string Email,
    [Required] string Password);
