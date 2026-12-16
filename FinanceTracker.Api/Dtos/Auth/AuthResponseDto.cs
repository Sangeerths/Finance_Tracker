namespace FinanceTracker.Api.Dtos.Auth;

public sealed record AuthResponseDto(string Token, AuthUserDto User);
