namespace FinanceTracker.Api.Data;

/// <summary>Named calls to the PostgreSQL routines in database-routines.sql.</summary>
public static class DbRoutines
{
    public const string KeepAlive = "SELECT public.ft_keepalive()";
    public const string RegisterUser = "SELECT public.ft_register_user(@Email, @PasswordHash)";
    public const string GetUserForLogin = "SELECT * FROM public.ft_get_user_for_login(@Email)";

    public const string ListAccounts = "SELECT * FROM public.ft_list_accounts(@UserId)";
    public const string CreateAccount = "SELECT public.ft_create_account(@UserId, @Name, @Type, @Currency, @OpeningBalance)";

    public const string ListCategories = "SELECT * FROM public.ft_list_categories(@UserId)";
    public const string CreateCategory = "SELECT public.ft_create_category(@UserId, @Name, @Type)";

    public const string CountTransactions = "SELECT public.ft_count_transactions(@UserId, @From, @To, @CategoryId, @AccountId)";
    public const string ListTransactions = "SELECT * FROM public.ft_list_transactions(@UserId, @From, @To, @CategoryId, @AccountId, @PageSize, @Offset)";
    public const string IsTransactionInputValid = "SELECT public.ft_is_transaction_input_valid(@UserId, @AccountId, @CategoryId, @Type)";
    public const string CreateTransaction = "SELECT public.ft_create_transaction(@UserId, @AccountId, @CategoryId, @Type, @Amount, @Description, @OccurredAtUtc)";
    public const string UpdateTransaction = "SELECT public.ft_update_transaction(@Id, @UserId, @AccountId, @CategoryId, @Type, @Amount, @Description, @OccurredAtUtc)";
    public const string DeleteTransaction = "SELECT public.ft_delete_transaction(@Id, @UserId)";

    public const string GetMonthlyTotals = "SELECT * FROM public.ft_monthly_totals(@UserId, @Start, @End)";
    public const string GetCurrencyBalances = "SELECT * FROM public.ft_currency_balances(@UserId)";
}
