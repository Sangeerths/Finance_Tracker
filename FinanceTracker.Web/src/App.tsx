import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, ChevronRight, CreditCard, LayoutDashboard, LogOut, Menu, Pencil, Plus, Search, ShieldCheck, Tag, Trash2, Wallet, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, setToken } from './api'
import type { Account, AccountType, Category, Summary, Transaction, TransactionInput, TxType } from './api'

type View = 'Overview' | 'Transactions' | 'Accounts' | 'Categories'
type Flash = { kind: 'error' | 'success'; text: string } | null
const money = (value: number, currency = 'USD') => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value)
const dateLabel = (value: string) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const icons = { grid: LayoutDashboard, arrow: ArrowLeftRight, card: CreditCard, tag: Tag, plus: Plus, search: Search, bell: Bell, logout: LogOut, chevron: ChevronRight, down: ChevronDown, calendar: CalendarDays, dots: Activity, wallet: Wallet, edit: Pencil, trash: Trash2, close: X, menu: Menu }
  const LucideIcon = icons[name as keyof typeof icons] || LayoutDashboard
  return <LucideIcon size={size} strokeWidth={1.8} aria-hidden="true" />
}

export default function App() {
  const [token, updateToken] = useState(sessionStorage.getItem('finance-token') || '')
  const [userEmail, setUserEmail] = useState(sessionStorage.getItem('finance-email') || '')
  const [view, setView] = useState<View>('Overview')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState<Flash>(null)
  const [modal, setModal] = useState<'transaction' | 'account' | 'category' | 'logout' | null>(null)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [page, setPage] = useState(1)
  const [totalTransactions, setTotalTransactions] = useState(0)
  const [accountFilter, setAccountFilter] = useState('')
  const [dateFilter, setDateFilter] = useState({ from: '', to: '' })
  const [search, setSearch] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [monthCursor, setMonthCursor] = useState(() => new Date())

  const loadData = useCallback(async () => {
    if (!token) return
    setBusy(true)
    try {
      const year = monthCursor.getFullYear(), month = monthCursor.getMonth() + 1
      const [nextAccounts, nextCategories, nextSummary, result] = await Promise.all([
        api.accounts(), api.categories(), api.summary(year, month),
        api.transactions({ page: view === 'Transactions' ? page : 1, pageSize: view === 'Transactions' ? 20 : 8,
          ...(accountFilter ? { accountId: Number(accountFilter) } : {}), ...(dateFilter.from ? { from: new Date(`${dateFilter.from}T00:00:00`).toISOString() } : {}),
          ...(dateFilter.to ? { to: new Date(`${dateFilter.to}T00:00:00`).toISOString() } : {}) }),
      ])
      setAccounts(nextAccounts); setCategories(nextCategories); setSummary(nextSummary); setTransactions(result.items); setTotalTransactions(result.total)
      setFlash(null)
    } catch (error) {
      setFlash({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load your finance data.' })
    } finally { setBusy(false) }
  }, [token, monthCursor, view, page, accountFilter, dateFilter])

  useEffect(() => { void loadData() }, [loadData])
  useEffect(() => {
    const expireSession = () => logout()
    window.addEventListener('finance:unauthorized', expireSession)
    return () => window.removeEventListener('finance:unauthorized', expireSession)
  }, [])
  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), 4500)
    return () => window.clearTimeout(timer)
  }, [flash])

  const filteredTransactions = useMemo(() => transactions.filter(item => `${item.description} ${item.category} ${item.account}`.toLowerCase().includes(search.toLowerCase())), [transactions, search])
  const mainCurrency = summary?.balances[0]?.currency || accounts[0]?.currency || 'USD'
  const totalBalance = summary?.balances.find(item => item.currency === mainCurrency)?.total ?? accounts.reduce((sum, account) => sum + account.balance, 0)

  function logout() {
    setToken(''); updateToken(''); setUserEmail(''); sessionStorage.removeItem('finance-email')
    setAccounts([]); setCategories([]); setTransactions([]); setSummary(null); setView('Overview'); setModal(null)
  }
  async function signIn(kind: 'login' | 'register', email: string, password: string) {
    const result = await api.auth(kind, email, password)
    setToken(result.token); updateToken(result.token); setUserEmail(result.user.email); sessionStorage.setItem('finance-email', result.user.email)
  }
  async function saveTransaction(input: TransactionInput) {
    if (editing) await api.updateTransaction(editing.id, input)
    else await api.createTransaction(input)
    setModal(null); setEditing(null); setFlash({ kind: 'success', text: editing ? 'Transaction updated.' : 'Transaction added.' }); await loadData()
  }
  async function removeTransaction(item: Transaction) {
    if (!window.confirm(`Delete this ${item.type.toLowerCase()} transaction?`)) return
    try { await api.deleteTransaction(item.id); setFlash({ kind: 'success', text: 'Transaction deleted.' }); await loadData() }
    catch (error) { setFlash({ kind: 'error', text: error instanceof Error ? error.message : 'Could not delete transaction.' }) }
  }

  if (!token) return <AuthScreen onSubmit={signIn} />

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#overview" aria-label="Pocketwise home" onClick={event => { event.preventDefault(); setView('Overview'); setMobileNav(false); window.history.replaceState(null, '', '#overview'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><span className="brand-mark"><Icon name="wallet" size={20} /></span><span>pocket<span className="brand-light">wise</span></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="primary-nav" aria-label="Main navigation">
        {(['Overview', 'Transactions', 'Accounts', 'Categories'] as View[]).map((item, index) => <button key={item} className={`nav-item ${view === item ? 'active' : ''}`} onClick={() => { setView(item); setMobileNav(false); setPage(1) }}>
          <Icon name={['grid', 'arrow', 'card', 'tag'][index]} /><span>{item}</span>{item === 'Transactions' && <span className="nav-count">{totalTransactions || ''}</span>}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="budget-tip"><span className="tip-spark">✳</span><div><strong>A little progress</strong><p>Your money, made clearer.</p></div><div className="tip-line"><i /></div></div>
        <button className="profile-button" onClick={() => setModal('logout')}><span className="avatar">{userEmail.slice(0, 1).toUpperCase() || 'U'}</span><span className="profile-text"><b>{userEmail || 'Your profile'}</b><small>Personal account</small></span><Icon name="logout" size={17} /></button>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <button className="mobile-menu icon-button" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation"><Icon name="menu" /></button>
        <div className="breadcrumb">Workspace <Icon name="chevron" size={14} /> <strong>{view}</strong></div>
        <div className="topbar-actions"><span className="today-pill"><span className="online-dot" /> All accounts synced</span><button className="icon-button notification-button" aria-label="Notifications"><Icon name="bell" size={19} /><i /></button><span className="top-avatar">{userEmail.slice(0, 1).toUpperCase() || 'U'}</span></div>
      </header>
      <div className="content-wrap">
        {flash && <div className={`toast ${flash.kind}`} role="status">{flash.kind === 'success' ? <Check size={17}/> : '!'}<span>{flash.text}</span><button onClick={() => setFlash(null)} aria-label="Dismiss"><Icon name="close" size={16} /></button></div>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} className="view-transition" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .22, ease: 'easeOut' }}>
            {view === 'Overview' && <Overview summary={summary} accounts={accounts} transactions={transactions} mainCurrency={mainCurrency} totalBalance={totalBalance} busy={busy} monthCursor={monthCursor} onMonthChange={setMonthCursor} onView={setView} onAdd={() => { setEditing(null); setModal('transaction') }} onEdit={item => { setEditing(item); setModal('transaction') }} />}
            {view === 'Transactions' && <TransactionsView items={filteredTransactions} accounts={accounts} total={totalTransactions} page={page} search={search} setSearch={setSearch} setPage={setPage} accountFilter={accountFilter} setAccountFilter={setAccountFilter} dateFilter={dateFilter} setDateFilter={setDateFilter} onAdd={() => { setEditing(null); setModal('transaction') }} onEdit={item => { setEditing(item); setModal('transaction') }} onDelete={removeTransaction} busy={busy} />}
            {view === 'Accounts' && <AccountsView accounts={accounts} currency={mainCurrency} onAdd={() => setModal('account')} onTransactions={() => setView('Transactions')} />}
            {view === 'Categories' && <CategoriesView categories={categories} onAdd={() => setModal('category')} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    {modal === 'transaction' && <TransactionModal accounts={accounts} categories={categories} editing={editing} onClose={() => { setModal(null); setEditing(null) }} onSave={saveTransaction} />}
    {modal === 'account' && <AccountModal onClose={() => setModal(null)} onSave={async input => { await api.createAccount(input); setModal(null); setFlash({ kind: 'success', text: 'Account created.' }); await loadData() }} />}
    {modal === 'category' && <CategoryModal onClose={() => setModal(null)} onSave={async input => { await api.createCategory(input); setModal(null); setFlash({ kind: 'success', text: 'Category created.' }); await loadData() }} />}
    {modal === 'logout' && <LogoutModal onCancel={() => setModal(null)} onConfirm={logout} />}
  </div>
}

function AuthScreen({ onSubmit }: { onSubmit: (kind: 'login' | 'register', email: string, password: string) => Promise<void> }) {
  const [kind, setKind] = useState<'login' | 'register'>('login')
  const [showAuth, setShowAuth] = useState(false)
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await onSubmit(kind, email, password) } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign in. Check that the API is running.') } finally { setBusy(false) } }
  const logo = <a className="landing-logo" href="#home" onClick={() => setShowAuth(false)}><span className="brand-mark"><Wallet size={19}/></span><span>pocketwise</span></a>
  if (!showAuth) return <div className="landing-page" id="home">
    <header className="landing-nav"><div className="landing-nav-inner">{logo}<nav aria-label="Landing page"><a href="#features">Features</a><a href="#about">Our approach</a></nav><div className="landing-nav-actions"><button className="landing-signin" onClick={() => { setKind('login'); setShowAuth(true) }}>Sign in</button><button className="landing-cta" onClick={() => { setKind('register'); setShowAuth(true) }}>Create account <ArrowUpRight size={16}/></button></div></div></header>
    <main>
      <section className="landing-hero"><motion.div className="landing-copy" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }}><div className="landing-kicker"><span/> PERSONAL FINANCE TRACKER</div><h1>Know what came in.<br/>Know where it <em>went.</em></h1><p>Pocketwise tracks your accounts, income, and expenses. Add your entries, then review the month.</p><div className="landing-actions"><button className="landing-cta landing-cta-large" onClick={() => { setKind('register'); setShowAuth(true) }}>Create an account <ArrowUpRight size={17}/></button><button className="landing-text-link" onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>What it does <ArrowRight size={16}/></button></div><div className="landing-trust"><span><ShieldCheck size={15}/> Entries you control</span><i/> <span>No bank connection</span></div></motion.div>
        <motion.div className="landing-preview" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .08, duration: .4 }}><div className="preview-top"><div><span className="preview-overline">POCKETWISE / TRANSACTIONS</span><h2>Record an entry</h2></div><span className="preview-date">FORM PREVIEW</span></div><div className="preview-form"><div className="preview-type"><span>Expense</span><span>Income</span></div><div className="preview-field preview-amount"><small>AMOUNT</small><strong><span>$</span> 0.00</strong></div><div className="preview-form-row"><div className="preview-field"><small>CATEGORY</small><strong>Select a category</strong></div><div className="preview-field"><small>DATE</small><strong>Today</strong></div></div><div className="preview-form-row"><div className="preview-field"><small>ACCOUNT</small><strong>Select an account</strong></div><div className="preview-field"><small>NOTE</small><strong>Add a description</strong></div></div><div className="preview-form-footer"><span>Enter your own figures. Nothing is prefilled.</span><span className="preview-save">Save entry <ArrowUpRight size={14}/></span></div></div></motion.div>
      </section>
      <section className="landing-features" id="features"><div className="features-heading"><span className="landing-kicker">WHAT POCKETWISE DOES</span><h2>Built around your own entries.</h2><p>No imported feed or guesswork. You decide what to track.</p></div><div className="feature-grid"><article><span className="feature-number">01</span><div className="feature-icon"><ArrowLeftRight size={20}/></div><h3>Record income and expenses</h3><p>Add an amount, category, account, and date. Edit or remove it whenever you need.</p></article><article><span className="feature-number">02</span><div className="feature-icon"><Wallet size={20}/></div><h3>Keep accounts together</h3><p>Track checking, savings, cash, cards, or any other account you use.</p></article><article><span className="feature-number">03</span><div className="feature-icon"><Activity size={20}/></div><h3>Review the month</h3><p>See monthly income, expenses, and balances update from your transactions.</p></article></div></section>
      <section className="landing-bottom" id="about"><div><span className="landing-kicker">HOW IT WORKS</span><h2>You enter it. Pocketwise keeps it organized.</h2><p>No bank connection and no imported transactions. Start with the accounts and entries you want to track.</p></div><button className="landing-cta" onClick={() => { setKind('register'); setShowAuth(true) }}>Create an account <ArrowUpRight size={16}/></button></section>
    </main><footer className="landing-footer">{logo}<span>Personal finance, at your pace.</span><small>© 2026 Pocketwise</small></footer>
  </div>
  return <div className="auth-page"><header className="auth-topbar">{logo}<button className="landing-text-link" onClick={() => setShowAuth(false)}><ChevronRight size={16} className="back-chevron"/> Back to home</button></header><div className="auth-panel"><div className="auth-form-wrap"><span className="eyebrow">{kind === 'login' ? 'YOUR MONEY, IN FOCUS' : 'A CLEARER START'}</span><h2>{kind === 'login' ? 'Welcome back' : 'Create your account'}</h2><p className="auth-subtitle">{kind === 'login' ? 'Sign in to pick up where you left off.' : 'Start keeping track of your finances.'}</p><form onSubmit={submit} className="auth-form"><label>Email address<input type="email" required maxLength={256} autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} /></label><label>Password<input type="password" required minLength={kind === 'register' ? 10 : 1} maxLength={128} autoComplete={kind === 'login' ? 'current-password' : 'new-password'} placeholder={kind === 'register' ? 'At least 10 characters' : 'Enter your password'} value={password} onChange={e => setPassword(e.target.value)} /></label>{error && <div className="auth-error">{error}</div>}<button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : kind === 'login' ? 'Sign in' : 'Create account'}<Icon name="chevron" size={17}/></button></form><div className="auth-switch">{kind === 'login' ? 'New to Pocketwise?' : 'Already have an account?'} <button onClick={() => { setKind(kind === 'login' ? 'register' : 'login'); setError('') }}>{kind === 'login' ? 'Create an account' : 'Sign in'}</button></div><div className="auth-privacy"><ShieldCheck size={15}/> Your data stays yours.</div></div><div className="auth-copyright">© 2026 Pocketwise</div></div></div>
}

function Overview({ summary, accounts, transactions, mainCurrency, totalBalance, busy, monthCursor, onMonthChange, onView, onAdd, onEdit }: {
  summary: Summary | null; accounts: Account[]; transactions: Transaction[]; mainCurrency: string; totalBalance: number; busy: boolean; monthCursor: Date
  onMonthChange: (date: Date) => void; onView: (view: View) => void; onAdd: () => void; onEdit: (item: Transaction) => void
}) {
  const monthName = monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const income = summary?.income || 0, expenses = summary?.expenses || 0
  const netRatio = income > 0 ? Math.max(0, Math.min(100, ((income - expenses) / income) * 100)) : 0
  return <>
    <section className="page-heading"><div><span className="eyebrow">YOUR FINANCIAL SNAPSHOT</span><h1>Good to see you<span className="heading-period">.</span></h1><p>Here’s what’s happening with your money.</p></div><div className="heading-actions"><div className="month-switch"><button onClick={() => onMonthChange(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))} aria-label="Previous month">‹</button><span><Icon name="calendar" size={16}/>{monthName}</span><button onClick={() => onMonthChange(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))} aria-label="Next month">›</button></div><button className="button button-primary" onClick={onAdd}><Icon name="plus" size={18}/> Add transaction</button></div></section>
    {accounts.length === 0 && <div className="setup-banner"><div className="setup-icon"><Icon name="wallet" size={20}/></div><div><b>Start with your first account</b><p>Add a checking account or savings account to begin tracking your money.</p></div><button className="button button-dark" onClick={() => onView('Accounts')}>Add an account <Icon name="chevron" size={16}/></button></div>}
    <section className="stat-grid">
      <motion.div className="stat-card balance-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .04 }}><div className="stat-top"><span>Total balance</span><span className="stat-icon mint"><Icon name="wallet" size={19}/></span></div><strong>{money(totalBalance, mainCurrency)}</strong><div className="stat-foot"><span className="stat-muted">Across {accounts.length} account{accounts.length === 1 ? '' : 's'}</span><span className="mini-line"><svg viewBox="0 0 86 24" preserveAspectRatio="none"><path d="M1 18 C12 17 13 8 24 12 S38 21 47 11 60 14 67 7 78 11 85 2"/></svg></span></div></motion.div>
      <motion.div className="stat-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .1 }}><div className="stat-top"><span>Income <small>· {monthName}</small></span><span className="stat-icon green"><ArrowUpRight size={18}/></span></div><strong>{money(income, mainCurrency)}</strong><div className="stat-foot"><span className="stat-muted">Money in</span><span className="stat-note positive">Income</span></div></motion.div>
      <motion.div className="stat-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .16 }}><div className="stat-top"><span>Expenses <small>· {monthName}</small></span><span className="stat-icon peach"><ArrowDownRight size={18}/></span></div><strong>{money(expenses, mainCurrency)}</strong><div className="stat-foot"><span className="stat-muted">Money out</span><span className="stat-note">Expenses</span></div></motion.div>
      <motion.div className="stat-card savings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .22 }}><div className="stat-top"><span>Saved this month</span><span className="stat-icon lavender"><Activity size={18}/></span></div><strong>{money(income - expenses, mainCurrency)}</strong><div className="savings-progress"><span style={{ width: `${netRatio}%` }}/></div><div className="stat-foot"><span className="stat-muted">Of your monthly income</span><span className="savings-percent">{Math.round(netRatio)}%</span></div></motion.div>
    </section>
    <section className="overview-grid">
      <div className="panel spending-panel"><div className="panel-heading"><div><h2>Monthly cash flow</h2><p>Income compared with expenses</p></div><span className="panel-period">{monthName}</span></div><div className="flow-total"><span>Net cash flow</span><strong className={income - expenses >= 0 ? 'text-positive' : 'text-negative'}>{money(income - expenses, mainCurrency)}</strong></div><div className="cashflow-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={[{ name: 'Income', amount: income }, { name: 'Expenses', amount: expenses }]} layout="vertical" margin={{ top: 7, right: 12, bottom: 0, left: 0 }}><CartesianGrid horizontal={false} stroke="#39413c"/><XAxis type="number" hide/><YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={78} tick={{ fill: '#c8cec8', fontSize: 13, fontWeight: 600 }}/><Tooltip cursor={{ fill: '#ffffff10' }} contentStyle={{ background: '#1b201e', border: '1px solid #59635d', borderRadius: 8, color: '#f0f1ed' }} labelStyle={{ color: '#f0f1ed' }} itemStyle={{ color: '#f0f1ed' }} formatter={(value) => money(Number(value), mainCurrency)}/><Bar dataKey="amount" radius={[0, 3, 3, 0]} barSize={25}><Cell fill="#a8bac1"/><Cell fill="#c3939a"/></Bar></BarChart></ResponsiveContainer></div><div className="flow-insight"><span>✳</span><p>{income === 0 && expenses === 0 ? 'Add transactions to see how your month is going.' : income >= expenses ? `You’ve kept ${Math.round(netRatio)}% of your income this month. Keep it up!` : 'Your spending is above income this month. Take a closer look at your transactions.'}</p></div></div>
      <div className="panel accounts-panel"><div className="panel-heading"><div><h2>Your accounts</h2><p>Balances at a glance</p></div><button className="text-button" onClick={() => onView('Accounts')}>View all <Icon name="chevron" size={15}/></button></div>{accounts.length ? <div className="account-preview-list">{accounts.slice(0, 4).map((account, i) => <div className="account-preview" key={account.id}><span className={`account-symbol symbol-${i % 4}`}><Icon name={account.type === 'CreditCard' ? 'card' : 'wallet'} size={17}/></span><div className="account-preview-name"><b>{account.name}</b><small>{account.type}</small></div><strong>{money(account.balance, account.currency)}</strong></div>)}</div> : <div className="empty-state compact"><span className="empty-illustration"><Icon name="wallet" size={23}/></span><b>No accounts yet</b><p>Create your first account to see balances here.</p><button className="text-button" onClick={() => onView('Accounts')}>Add an account <Icon name="chevron" size={15}/></button></div>}<button className="add-account-link" onClick={() => onView('Accounts')}><span>+</span> Add another account</button></div>
    </section>
    <section className="panel transactions-panel"><div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest money moves</p></div><button className="text-button" onClick={() => onView('Transactions')}>See all transactions <Icon name="chevron" size={15}/></button></div><TransactionTable items={transactions.slice(0, 5)} currency={mainCurrency} onEdit={onEdit} /></section>
    {busy && <div className="loading-line"><i/></div>}
  </>
}

function TransactionTable({ items, currency, onEdit, onDelete }: { items: Transaction[]; currency: string; onEdit?: (item: Transaction) => void; onDelete?: (item: Transaction) => void }) {
  if (!items.length) return <div className="empty-state table-empty"><span className="empty-illustration"><Icon name="arrow" size={23}/></span><b>No transactions yet</b><p>Your income and expenses will show up here.</p></div>
  return <div className="table-scroll"><table className="transactions-table"><thead><tr><th>Transaction</th><th>Category</th><th>Account</th><th>Date</th><th className="amount-cell">Amount</th>{onEdit && <th aria-label="Actions"/>}</tr></thead><tbody>{items.map(item => <tr key={item.id}><td><span className={`tx-icon ${item.type === 'Income' ? 'tx-income' : 'tx-expense'}`}><Icon name={item.type === 'Income' ? 'arrow' : 'card'} size={16}/></span><span className="tx-name"><b>{item.description || item.category}</b><small>{item.type}</small></span></td><td><span className="category-chip">{item.category}</span></td><td>{item.account}</td><td>{dateLabel(item.occurredAtUtc)}</td><td className={`amount-cell ${item.type === 'Income' ? 'amount-income' : ''}`}>{item.type === 'Income' ? '+' : '−'}{money(item.amount, currency)}</td>{onEdit && <td><div className="row-actions"><button onClick={() => onEdit(item)} aria-label="Edit transaction"><Icon name="edit" size={15}/></button>{onDelete && <button onClick={() => onDelete(item)} aria-label="Delete transaction"><Icon name="trash" size={15}/></button>}</div></td>}</tr>)}</tbody></table></div>
}

function TransactionsView({ items, accounts, total, page, search, setSearch, setPage, accountFilter, setAccountFilter, dateFilter, setDateFilter, onAdd, onEdit, onDelete, busy }: {
  items: Transaction[]; accounts: Account[]; total: number; page: number; search: string; setSearch: (v: string) => void; setPage: (v: number) => void
  accountFilter: string; setAccountFilter: (v: string) => void; dateFilter: { from: string; to: string }; setDateFilter: (v: { from: string; to: string }) => void
  onAdd: () => void; onEdit: (item: Transaction) => void; onDelete: (item: Transaction) => void; busy: boolean
}) {
  const pages = Math.max(1, Math.ceil(total / 20))
  return <><section className="page-heading"><div><span className="eyebrow">YOUR MONEY, MOVEMENT BY MOVEMENT</span><h1>Transactions<span className="heading-period">.</span></h1><p>Every little thing adds up. Keep track of it all.</p></div><button className="button button-primary" onClick={onAdd}><Icon name="plus" size={18}/> Add transaction</button></section>
    <div className="panel transactions-panel full-transactions"><div className="table-toolbar"><div className="toolbar-search"><Icon name="search" size={17}/><input placeholder="Search transactions" value={search} onChange={e => setSearch(e.target.value)} /></div><div className="toolbar-filters"><label className="select-wrap"><span className="visually-hidden">Filter by account</span><select value={accountFilter} onChange={e => { setAccountFilter(e.target.value); setPage(1) }}><option value="">All accounts</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select><Icon name="down" size={15}/></label><label className="date-filter"><Icon name="calendar" size={15}/><input aria-label="From date" type="date" value={dateFilter.from} onChange={e => { setDateFilter({ ...dateFilter, from: e.target.value }); setPage(1) }}/></label><label className="date-filter"><span>to</span><input aria-label="To date" type="date" value={dateFilter.to} onChange={e => { setDateFilter({ ...dateFilter, to: e.target.value }); setPage(1) }}/></label></div></div>
      <TransactionTable items={items} currency={accounts[0]?.currency || 'USD'} onEdit={onEdit} onDelete={onDelete}/><div className="pagination"><span>Showing <b>{total ? (page - 1) * 20 + 1 : 0}–{Math.min(page * 20, total)}</b> of <b>{total}</b> transactions</span><div><button disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}>‹ Previous</button><span className="page-number">{page} / {pages}</span><button disabled={page >= pages || busy} onClick={() => setPage(page + 1)}>Next ›</button></div></div>
    </div></>
}

function AccountsView({ accounts, currency, onAdd, onTransactions }: { accounts: Account[]; currency: string; onAdd: () => void; onTransactions: () => void }) {
  return <><section className="page-heading"><div><span className="eyebrow">THE PLACES YOUR MONEY LIVES</span><h1>Accounts<span className="heading-period">.</span></h1><p>A clear picture of what you have, all in one place.</p></div><button className="button button-primary" onClick={onAdd}><Icon name="plus" size={18}/> Add account</button></section><div className="account-summary-strip"><span className="summary-icon"><Icon name="wallet" size={19}/></span><div><small>Total across {accounts.length} account{accounts.length === 1 ? '' : 's'}</small><strong>{money(accounts.filter(a => a.currency === currency).reduce((sum, a) => sum + a.balance, 0), currency)}</strong></div><span className="summary-note">Balances grouped by currency</span></div>{accounts.length ? <div className="account-card-grid">{accounts.map((account, i) => <article className="account-card" key={account.id}><div className="account-card-top"><span className={`account-symbol symbol-${i % 4}`}><Icon name={account.type === 'CreditCard' ? 'card' : 'wallet'} size={19}/></span><span className="account-type-pill">{account.type}</span></div><h3>{account.name}</h3><p>Current balance</p><strong>{money(account.balance, account.currency)}</strong><div className="account-card-bottom"><span>Opening balance</span><b>{money(account.openingBalance, account.currency)}</b></div><button className="account-activity" onClick={onTransactions}>View transactions <Icon name="chevron" size={15}/></button></article>)}</div> : <div className="panel page-empty"><span className="empty-illustration"><Icon name="wallet" size={25}/></span><h3>Your accounts will live here</h3><p>Add your checking, savings, cash, or card accounts to get started.</p><button className="button button-primary" onClick={onAdd}><Icon name="plus" size={17}/> Add your first account</button></div>}</>
}

function CategoriesView({ categories, onAdd }: { categories: Category[]; onAdd: () => void }) {
  const income = categories.filter(c => c.type === 'Income'), expenses = categories.filter(c => c.type === 'Expense')
  return <><section className="page-heading"><div><span className="eyebrow">GIVE EVERY DOLLAR A PLACE</span><h1>Categories<span className="heading-period">.</span></h1><p>Make it easier to see where your money comes from and goes.</p></div><button className="button button-primary" onClick={onAdd}><Icon name="plus" size={18}/> Add category</button></section><div className="category-columns"><CategoryGroup title="Income" subtitle="Money coming in" type="Income" items={income}/><CategoryGroup title="Expenses" subtitle="Money going out" type="Expense" items={expenses}/></div></>
}
function CategoryGroup({ title, subtitle, type, items }: { title: string; subtitle: string; type: TxType; items: Category[] }) {
  return <section className="panel category-group"><div className="panel-heading"><div><h2>{title}</h2><p>{subtitle}</p></div><span className={`category-count ${type === 'Income' ? 'count-income' : 'count-expense'}`}>{items.length}</span></div><div className="category-list">{items.length ? items.map((item, i) => <div className="category-row" key={item.id}><span className={`category-dot category-dot-${i % 6}`}/><b>{item.name}</b><span className="category-type">{type}</span></div>) : <div className="category-empty">No categories yet</div>}</div></section>
}

function ModalFrame({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { function key(e: KeyboardEvent) { if (e.key === 'Escape') onClose() } window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [onClose])
  return <div className="modal-scrim" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="eyebrow">POCKETWISE</span><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div>{children}</section></div>
}

function TransactionModal({ accounts, categories, editing, onClose, onSave }: { accounts: Account[]; categories: Category[]; editing: Transaction | null; onClose: () => void; onSave: (input: TransactionInput) => Promise<void> }) {
  const [type, setType] = useState<TxType>(editing?.type || 'Expense'); const [accountId, setAccountId] = useState(String(editing?.accountId || accounts[0]?.id || '')); const [categoryId, setCategoryId] = useState(String(editing?.categoryId || ''))
  const [amount, setAmount] = useState(editing ? String(editing.amount) : ''); const [description, setDescription] = useState(editing?.description || '')
  const [date, setDate] = useState(editing ? new Date(editing.occurredAtUtc).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const availableCategories = categories.filter(item => item.type === type)
  useEffect(() => { if (!availableCategories.some(c => String(c.id) === categoryId)) setCategoryId(String(availableCategories[0]?.id || '')) }, [type, categories])
  async function submit(e: FormEvent) { e.preventDefault(); setError(''); setBusy(true); try { await onSave({ accountId: Number(accountId), categoryId: Number(categoryId), type, amount: Number(amount), description, occurredAtUtc: new Date(`${date}T12:00:00`).toISOString() }) } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save transaction.') } finally { setBusy(false) } }
  return <ModalFrame title={editing ? 'Edit transaction' : 'Add a transaction'} subtitle="A small detail, captured for the bigger picture." onClose={onClose}><form className="modal-form" onSubmit={submit}><div className="type-toggle"><button type="button" className={type === 'Expense' ? 'selected expense-selected' : ''} onClick={() => setType('Expense')}>↘ Expense</button><button type="button" className={type === 'Income' ? 'selected income-selected' : ''} onClick={() => setType('Income')}>↗ Income</button></div><label>Amount<div className="amount-input-wrap"><span>{accounts.find(a => String(a.id) === accountId)?.currency || 'USD'}</span><input autoFocus required type="number" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)}/></div></label><label>Description<input maxLength={240} placeholder="What was this for?" value={description} onChange={e => setDescription(e.target.value)}/></label><div className="form-two"><label>Account<select required value={accountId} onChange={e => setAccountId(e.target.value)}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Category<select required value={categoryId} onChange={e => setCategoryId(e.target.value)}>{availableCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div><label>Date<input type="date" required value={date} onChange={e => setDate(e.target.value)}/></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-plain" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy || !accounts.length || !availableCategories.length}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save transaction'}</button></div>{!accounts.length && <p className="inline-help">Add an account before recording a transaction.</p>}</form></ModalFrame>
}

function AccountModal({ onClose, onSave }: { onClose: () => void; onSave: (input: { name: string; type: AccountType; currency: string; openingBalance: number }) => Promise<void> }) {
  const [name, setName] = useState(''); const [type, setType] = useState<AccountType>('Checking'); const [currency, setCurrency] = useState('USD'); const [balance, setBalance] = useState('0'); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave({ name, type, currency: currency.toUpperCase(), openingBalance: Number(balance) }) } catch (e) { setError(e instanceof Error ? e.message : 'Unable to create account.') } finally { setBusy(false) } }
  return <ModalFrame title="Add an account" subtitle="Give your money a home in Pocketwise." onClose={onClose}><form className="modal-form" onSubmit={submit}><label>Account name<input required maxLength={80} autoFocus placeholder="e.g. Everyday checking" value={name} onChange={e => setName(e.target.value)}/></label><div className="form-two"><label>Account type<select value={type} onChange={e => setType(e.target.value as AccountType)}>{['Checking','Savings','CreditCard','Cash','Investment','Other'].map(x => <option key={x} value={x}>{x === 'CreditCard' ? 'Credit card' : x}</option>)}</select></label><label>Currency<select value={currency} onChange={e => setCurrency(e.target.value)}>{['USD','INR','EUR','GBP','CAD','AUD','JPY'].map(c => <option key={c}>{c}</option>)}</select></label></div><label>Opening balance<input type="number" step="0.01" value={balance} onChange={e => setBalance(e.target.value)}/><small className="field-note">You can enter a negative opening balance for a credit card.</small></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-plain" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Create account'}</button></div></form></ModalFrame>
}

function CategoryModal({ onClose, onSave }: { onClose: () => void; onSave: (input: { name: string; type: TxType }) => Promise<void> }) {
  const [name, setName] = useState(''); const [type, setType] = useState<TxType>('Expense'); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave({ name, type }) } catch (e) { setError(e instanceof Error ? e.message : 'Unable to create category.') } finally { setBusy(false) } }
  return <ModalFrame title="Add a category" subtitle="Use a name that makes sense to you." onClose={onClose}><form className="modal-form" onSubmit={submit}><label>Category name<input required autoFocus maxLength={60} placeholder="e.g. Coffee, freelance" value={name} onChange={e => setName(e.target.value)}/></label><label>Category type<select value={type} onChange={e => setType(e.target.value as TxType)}><option value="Expense">Expense</option><option value="Income">Income</option></select></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-plain" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Create category'}</button></div></form></ModalFrame>
}

function LogoutModal({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return <ModalFrame title="Log out?" subtitle="Are you sure you want to leave your Pocketwise account?" onClose={onCancel}>
    <div className="modal-actions logout-actions"><button className="button button-plain" onClick={onCancel}>Stay signed in</button><button className="button button-danger" onClick={onConfirm}>Log out</button></div>
  </ModalFrame>
}
