-- Run schema.sql first. These functions keep query and write logic in PostgreSQL.

CREATE OR REPLACE FUNCTION public.ft_register_user(p_email varchar, p_password_hash text)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    new_user_id integer;
BEGIN
    INSERT INTO public.users (email, passwordhash)
    VALUES (lower(trim(p_email)), p_password_hash)
    RETURNING id INTO new_user_id;

    INSERT INTO public.categories (userid, name, type)
    VALUES
        (new_user_id, 'Salary', 'Income'),
        (new_user_id, 'Other income', 'Income'),
        (new_user_id, 'Food', 'Expense'),
        (new_user_id, 'Transport', 'Expense'),
        (new_user_id, 'Housing', 'Expense'),
        (new_user_id, 'Utilities', 'Expense'),
        (new_user_id, 'Other expense', 'Expense');

    RETURN new_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.ft_get_user_for_login(p_email varchar)
RETURNS TABLE (id integer, email varchar, passwordhash text)
LANGUAGE sql STABLE
AS $$
    SELECT u.id, u.email, u.passwordhash
    FROM public.users AS u
    WHERE u.email = lower(trim(p_email));
$$;

CREATE OR REPLACE FUNCTION public.ft_list_accounts(p_user_id integer)
RETURNS TABLE (id integer, name varchar, type varchar, currency varchar, openingbalance numeric, balance numeric)
LANGUAGE sql STABLE
AS $$
    SELECT a.id, a.name, a.type, a.currency, a.openingbalance,
           a.openingbalance + COALESCE(SUM(CASE WHEN t.type = 'Income' THEN t.amount WHEN t.type = 'Expense' THEN -t.amount ELSE 0 END), 0) AS balance
    FROM public.accounts AS a
    LEFT JOIN public.transactions AS t ON t.accountid = a.id AND t.userid = a.userid
    WHERE a.userid = p_user_id
    GROUP BY a.id, a.name, a.type, a.currency, a.openingbalance
    ORDER BY a.name;
$$;

CREATE OR REPLACE FUNCTION public.ft_create_account(p_user_id integer, p_name varchar, p_type varchar, p_currency varchar, p_opening_balance numeric)
RETURNS integer
LANGUAGE sql
AS $$
    INSERT INTO public.accounts (userid, name, type, currency, openingbalance)
    VALUES (p_user_id, trim(p_name), p_type, upper(p_currency), p_opening_balance)
    RETURNING id;
$$;

CREATE OR REPLACE FUNCTION public.ft_list_categories(p_user_id integer)
RETURNS TABLE (id integer, name varchar, type varchar)
LANGUAGE sql STABLE
AS $$
    SELECT c.id, c.name, c.type
    FROM public.categories AS c
    WHERE c.userid = p_user_id
    ORDER BY c.type, c.name;
$$;

CREATE OR REPLACE FUNCTION public.ft_create_category(p_user_id integer, p_name varchar, p_type varchar)
RETURNS integer
LANGUAGE sql
AS $$
    INSERT INTO public.categories (userid, name, type)
    VALUES (p_user_id, trim(p_name), p_type)
    RETURNING id;
$$;

CREATE OR REPLACE FUNCTION public.ft_count_transactions(
    p_user_id integer, p_from timestamptz, p_to timestamptz, p_category_id integer, p_account_id integer)
RETURNS integer
LANGUAGE sql STABLE
AS $$
    SELECT count(*)::integer
    FROM public.transactions AS t
    WHERE t.userid = p_user_id
      AND (p_from IS NULL OR t.occurredatutc >= p_from)
      AND (p_to IS NULL OR t.occurredatutc < p_to)
      AND (p_category_id IS NULL OR t.categoryid = p_category_id)
      AND (p_account_id IS NULL OR t.accountid = p_account_id);
$$;

CREATE OR REPLACE FUNCTION public.ft_list_transactions(
    p_user_id integer, p_from timestamptz, p_to timestamptz, p_category_id integer, p_account_id integer,
    p_page_size integer, p_offset bigint)
RETURNS TABLE (
    id integer, accountid integer, account varchar, categoryid integer, category varchar,
    type varchar, amount numeric, description varchar, occurredatutc timestamptz)
LANGUAGE sql STABLE
AS $$
    SELECT t.id, t.accountid, a.name, t.categoryid, c.name, t.type, t.amount, t.description, t.occurredatutc
    FROM public.transactions AS t
    JOIN public.accounts AS a ON a.id = t.accountid AND a.userid = t.userid
    JOIN public.categories AS c ON c.id = t.categoryid AND c.userid = t.userid
    WHERE t.userid = p_user_id
      AND (p_from IS NULL OR t.occurredatutc >= p_from)
      AND (p_to IS NULL OR t.occurredatutc < p_to)
      AND (p_category_id IS NULL OR t.categoryid = p_category_id)
      AND (p_account_id IS NULL OR t.accountid = p_account_id)
    ORDER BY t.occurredatutc DESC, t.id DESC
    LIMIT p_page_size OFFSET p_offset;
$$;

CREATE OR REPLACE FUNCTION public.ft_is_transaction_input_valid(p_user_id integer, p_account_id integer, p_category_id integer, p_type varchar)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.accounts AS a
        JOIN public.categories AS c ON c.userid = a.userid
        WHERE a.id = p_account_id AND a.userid = p_user_id
          AND c.id = p_category_id AND c.type = p_type
    );
$$;

CREATE OR REPLACE FUNCTION public.ft_create_transaction(
    p_user_id integer, p_account_id integer, p_category_id integer, p_type varchar,
    p_amount numeric, p_description varchar, p_occurred_at_utc timestamptz)
RETURNS integer
LANGUAGE sql
AS $$
    INSERT INTO public.transactions (userid, accountid, categoryid, type, amount, description, occurredatutc)
    VALUES (p_user_id, p_account_id, p_category_id, p_type, p_amount, trim(p_description), p_occurred_at_utc)
    RETURNING id;
$$;

CREATE OR REPLACE FUNCTION public.ft_update_transaction(
    p_id integer, p_user_id integer, p_account_id integer, p_category_id integer, p_type varchar,
    p_amount numeric, p_description varchar, p_occurred_at_utc timestamptz)
RETURNS integer
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.transactions
    SET accountid = p_account_id, categoryid = p_category_id, type = p_type, amount = p_amount,
        description = trim(p_description), occurredatutc = p_occurred_at_utc
    WHERE id = p_id AND userid = p_user_id;
    IF NOT FOUND THEN RETURN NULL; END IF;
    RETURN p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.ft_delete_transaction(p_id integer, p_user_id integer)
RETURNS integer
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM public.transactions WHERE id = p_id AND userid = p_user_id;
    IF NOT FOUND THEN RETURN NULL; END IF;
    RETURN p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.ft_monthly_totals(p_user_id integer, p_start timestamptz, p_end timestamptz)
RETURNS TABLE (income numeric, expenses numeric)
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(SUM(CASE WHEN t.type = 'Income' THEN t.amount ELSE 0 END), 0),
           COALESCE(SUM(CASE WHEN t.type = 'Expense' THEN t.amount ELSE 0 END), 0)
    FROM public.transactions AS t
    WHERE t.userid = p_user_id AND t.occurredatutc >= p_start AND t.occurredatutc < p_end;
$$;

CREATE OR REPLACE FUNCTION public.ft_currency_balances(p_user_id integer)
RETURNS TABLE (currency varchar, total numeric)
LANGUAGE sql STABLE
AS $$
    SELECT a.currency, SUM(a.openingbalance + COALESCE(t.balance_change, 0)) AS total
    FROM public.accounts AS a
    LEFT JOIN LATERAL (
        SELECT SUM(CASE WHEN tx.type = 'Income' THEN tx.amount ELSE -tx.amount END) AS balance_change
        FROM public.transactions AS tx
        WHERE tx.accountid = a.id AND tx.userid = a.userid
    ) AS t ON TRUE
    WHERE a.userid = p_user_id
    GROUP BY a.currency;
$$;
CREATE OR REPLACE FUNCTION public.ft_keepalive()
RETURNS boolean
LANGUAGE sql
AS $$
    SELECT true;
$$;
