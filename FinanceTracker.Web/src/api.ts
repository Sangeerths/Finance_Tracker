export type TxType = 'Income' | 'Expense'
export type AccountType = 'Checking' | 'Savings' | 'CreditCard' | 'Cash' | 'Investment' | 'Other'

export interface Account {
  id: number; name: string; type: AccountType; currency: string; openingBalance: number; balance: number
}
export interface Category { id: number; name: string; type: TxType }
export interface Transaction {
  id: number; accountId: number; account: string; categoryId: number; category: string
  type: TxType; amount: number; description: string; occurredAtUtc: string
}
export interface Summary {
  year: number; month: number; income: number; expenses: number; net: number
  balances: { currency: string; total: number }[]
}
export interface TransactionInput {
  accountId: number; categoryId: number; type: TxType; amount: number; description: string; occurredAtUtc: string
}

const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5101/api').replace(/\/$/, '')
localStorage.removeItem('finance-token')
localStorage.removeItem('finance-email')
let token = sessionStorage.getItem('finance-token') || ''
export function setToken(value: string) {
  token = value
  value ? sessionStorage.setItem('finance-token', value) : sessionStorage.removeItem('finance-token')
  localStorage.removeItem('finance-token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  })
  if (!response.ok) {
    if (response.status === 401 && token) {
      setToken('')
      window.dispatchEvent(new Event('finance:unauthorized'))
    }
    const payload = await response.json().catch(() => null)
    const detail = payload?.message || payload?.title || `Request failed (${response.status})`
    throw new Error(detail)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function field<T>(row: Record<string, unknown>, key: string): T {
  const pascalKey = key[0].toUpperCase() + key.slice(1)
  const entry = Object.entries(row).find(([name]) => name.toLowerCase() === key.toLowerCase())
  return (row[key] ?? row[pascalKey] ?? entry?.[1]) as T
}
function normalizeAccount(row: Record<string, unknown>): Account {
  return { id: field(row, 'id'), name: field(row, 'name'), type: field(row, 'type'), currency: field(row, 'currency'), openingBalance: Number(field(row, 'openingBalance')), balance: Number(field(row, 'balance') ?? field(row, 'openingBalance')) }
}
function normalizeCategory(row: Record<string, unknown>): Category {
  return { id: field(row, 'id'), name: field(row, 'name'), type: field(row, 'type') }
}
function normalizeTransaction(row: Record<string, unknown>): Transaction {
  return { id: field(row, 'id'), accountId: field(row, 'accountId'), account: field(row, 'account'), categoryId: field(row, 'categoryId'), category: field(row, 'category'), type: field(row, 'type'), amount: Number(field(row, 'amount')), description: field(row, 'description') || '', occurredAtUtc: field(row, 'occurredAtUtc') }
}

export const api = {
  async auth(kind: 'login' | 'register', email: string, password: string) {
    return request<{ token: string; user: { id: number; email: string } }>(`/auth/${kind}`, { method: 'POST', body: JSON.stringify({ email, password }) })
  },
  async accounts() { return (await request<Record<string, unknown>[]>('/accounts')).map(normalizeAccount) },
  async categories() { return (await request<Record<string, unknown>[]>('/categories')).map(normalizeCategory) },
  async createAccount(input: { name: string; type: AccountType; currency: string; openingBalance: number }) {
    return request('/accounts', { method: 'POST', body: JSON.stringify(input) })
  },
  async createCategory(input: { name: string; type: TxType }) {
    return request('/categories', { method: 'POST', body: JSON.stringify(input) })
  },
  async transactions(params: { page?: number; pageSize?: number; from?: string; to?: string; accountId?: number }) {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)) })
    const result = await request<{ items: Record<string, unknown>[]; page: number; pageSize: number; total: number }>(`/transactions?${query}`)
    return { ...result, items: result.items.map(normalizeTransaction) }
  },
  async createTransaction(input: TransactionInput) { return request('/transactions', { method: 'POST', body: JSON.stringify(input) }) },
  async updateTransaction(id: number, input: TransactionInput) { return request(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(input) }) },
  async deleteTransaction(id: number) { return request<void>(`/transactions/${id}`, { method: 'DELETE' }) },
  async summary(year: number, month: number) {
    const result = await request<Record<string, unknown>>(`/dashboard/summary?year=${year}&month=${month}`)
    const rawBalances = field<Record<string, unknown>[]>(result, 'balances') || []
    return {
      year: field<number>(result, 'year'), month: field<number>(result, 'month'),
      income: Number(field(result, 'income')), expenses: Number(field(result, 'expenses')), net: Number(field(result, 'net')),
      balances: rawBalances.map(row => ({ currency: field<string>(row, 'currency'), total: Number(field(row, 'total')) })),
    } satisfies Summary
  },
}
