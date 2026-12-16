using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Dapper;
using FinanceTracker.Api.Data;
using FinanceTracker.Api.Dtos.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

namespace FinanceTracker.Api.Controllers;

[Route("api/auth")]
public sealed class AuthController(PostgresConnectionFactory connections, IConfiguration config) : ApiControllerBase
{
    private readonly PasswordHasher<AuthUser> _hasher = new();

    [AllowAnonymous, EnableRateLimiting("auth-register"), HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        await using var db = connections.Create();
        await db.OpenAsync();
        var email = request.Email.Trim().ToLowerInvariant();
        var user = new AuthUser { Email = email };
        user.PasswordHash = _hasher.HashPassword(user, request.Password);
        try
        {
            user.Id = await db.ExecuteScalarAsync<int>(DbRoutines.RegisterUser, new { Email = email, PasswordHash = user.PasswordHash });
        }
        catch (Npgsql.PostgresException ex) when (ex.SqlState == Npgsql.PostgresErrorCodes.UniqueViolation)
        {
            return Conflict(new { message = "An account with this email already exists." });
        }
        return Ok(new AuthResponseDto(CreateToken(user), new AuthUserDto(user.Id, user.Email)));
    }

    [AllowAnonymous, EnableRateLimiting("auth-login"), HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        await using var db = connections.Create();
        var user = await db.QuerySingleOrDefaultAsync<AuthUser>(DbRoutines.GetUserForLogin, new { Email = request.Email.Trim().ToLowerInvariant() });
        if (user is null || _hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
            return Unauthorized(new { message = "Email or password is incorrect." });
        return Ok(new AuthResponseDto(CreateToken(user), new AuthUserDto(user.Id, user.Email)));
    }

    private string CreateToken(AuthUser user)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(config["Jwt:Issuer"], config["Jwt:Audience"],
            [new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()), new Claim(ClaimTypes.Email, user.Email)],
            expires: DateTime.UtcNow.AddHours(1), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private sealed class AuthUser { public int Id { get; set; } public string Email { get; set; } = ""; public string PasswordHash { get; set; } = ""; }
}
