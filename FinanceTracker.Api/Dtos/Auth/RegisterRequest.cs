using System.ComponentModel.DataAnnotations;

namespace FinanceTracker.Api.Dtos.Auth;

public sealed record RegisterRequest(
    [Required, EmailAddress, MaxLength(256)] string Email,
    [Required, MinLength(10), MaxLength(128)] string Password);
