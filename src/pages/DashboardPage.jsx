import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext.jsx';
import {
  calculateBudgetSummary,
  calculateCategoryBreakdown,
  calculateMonthlyIncome,
  filterExpenses,
  getAvailableMonths,
  sortExpenses,
} from '../services/financeCalculations.js';
import { generateSpendingInsights } from '../services/insightsService.js';
import { formatCurrency, formatDate, formatMonthLabel, getTodayISO, getMonthKey } from '../utils/formatters.js';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ProgressBar } from '../components/common/ProgressBar.jsx';
import { CategorySpendingChart } from '../components/dashboard/CategorySpendingChart.jsx';
import { ExpenseFormModal } from '../components/transactions/ExpenseFormModal.jsx';
import { IncomeFormModal } from '../components/transactions/IncomeFormModal.jsx';

export function DashboardPage() {
  const { state, activeMonth, setActiveMonth } = useFinance();
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);

  const currency = state.settings?.currency || 'INR';
  const trackIncome = Boolean(state.settings?.trackIncome);
  const currentMonthKey = getMonthKey(getTodayISO());

  const availableMonths = useMemo(
    () => getAvailableMonths(state, currentMonthKey),
    [state, currentMonthKey]
  );

  const monthExpenses = useMemo(
    () => sortExpenses(filterExpenses(state.expenses, { monthKey: activeMonth }), 'date-desc'),
    [state.expenses, activeMonth]
  );

  const currentBudget = state.budgets?.[activeMonth];
  const budgetSummary = useMemo(
    () => calculateBudgetSummary(currentBudget, state.expenses, activeMonth),
    [currentBudget, state.expenses, activeMonth]
  );

  const categoryBreakdown = useMemo(
    () => calculateCategoryBreakdown(state.expenses, state.categories, activeMonth),
    [state.expenses, state.categories, activeMonth]
  );

  const monthlyIncome = useMemo(
    () => calculateMonthlyIncome(state.incomes, activeMonth),
    [state.incomes, activeMonth]
  );

  const categoryById = useMemo(
    () => Object.fromEntries(state.categories.map((cat) => [cat.id, cat])),
    [state.categories]
  );

  const recentTransactions = monthExpenses.slice(0, 5);
  const topCategory = categoryBreakdown[0] || null;
  const insightsReport = useMemo(
    () => generateSpendingInsights({ state, activeMonth }),
    [state, activeMonth]
  );

  const budgetTone =
    budgetSummary.status === 'exceeded'
      ? 'danger'
      : budgetSummary.status === 'warning'
      ? 'warning'
      : 'healthy';

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Financial overview for <strong>{formatMonthLabel(activeMonth)}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <select
            aria-label="Select month"
            className="form-select"
            style={{ width: 'auto', minWidth: 165 }}
            value={activeMonth}
            onChange={(e) => setActiveMonth(e.target.value)}
          >
            {availableMonths.map((monthKey) => (
              <option key={monthKey} value={monthKey}>
                {formatMonthLabel(monthKey)}
              </option>
            ))}
          </select>

          {trackIncome && (
            <Button variant="secondary" onClick={() => setIsIncomeModalOpen(true)}>
              <Plus size={16} />
              Income
            </Button>
          )}

          <Button variant="primary" onClick={() => setIsExpenseModalOpen(true)}>
            <Plus size={16} />
            Quick Add Expense
          </Button>
        </div>
      </header>

      {/* Top KPI Cards */}
      <div className="grid-kpi">
        <Card title="Monthly Spending" subtitle={`${monthExpenses.length} transaction(s)`}>
          <div className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 800 }}>
            {formatCurrency(budgetSummary.spent, currency)}
          </div>
          <p className="form-hint" style={{ marginTop: 6 }}>
            {topCategory
              ? `Top: ${topCategory.name} (${topCategory.sharePercent}%)`
              : 'No expenses logged this month'}
          </p>
        </Card>

        <Card
          title="Remaining Budget"
          subtitle={
            budgetSummary.allocated > 0
              ? `of ${formatCurrency(budgetSummary.allocated, currency)} (${budgetSummary.mode})`
              : 'No budget limit set'
          }
        >
          {budgetSummary.allocated > 0 ? (
            <>
              <div
                className="tabular-nums"
                style={{
                  fontSize: '1.65rem',
                  fontWeight: 800,
                  color:
                    budgetSummary.status === 'exceeded'
                      ? 'var(--status-danger)'
                      : 'var(--text-primary)',
                }}
              >
                {budgetSummary.status === 'exceeded'
                  ? `-${formatCurrency(budgetSummary.overBy, currency)}`
                  : formatCurrency(budgetSummary.remaining, currency)}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                {budgetSummary.status === 'exceeded'
                  ? 'Budget exceeded for this month'
                  : 'Available to spend safely'}
              </p>
            </>
          ) : (
            <>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                Not Configured
              </div>
              <Link
                to="/budgets"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  marginTop: 8,
                  fontSize: '0.82rem',
                  color: 'var(--brand-primary)',
                  fontWeight: 600,
                }}
              >
                Set monthly budget <ArrowRight size={14} />
              </Link>
            </>
          )}
        </Card>

        <Card title="Budget Utilization" subtitle="Monthly progress">
          {budgetSummary.allocated > 0 ? (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span className="tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                  {budgetSummary.rawUtilizationPercent}%
                </span>
                <Badge
                  tone={
                    budgetSummary.status === 'exceeded'
                      ? 'danger'
                      : budgetSummary.status === 'warning'
                      ? 'warning'
                      : 'success'
                  }
                >
                  {budgetSummary.status === 'exceeded'
                    ? 'Over Budget'
                    : budgetSummary.status === 'warning'
                    ? 'Near Limit'
                    : 'On Track'}
                </Badge>
              </div>
              <ProgressBar
                value={budgetSummary.utilizationPercent}
                tone={budgetTone}
                label="Monthly budget utilization"
              />
            </div>
          ) : (
            <p className="form-hint" style={{ marginTop: 4 }}>
              Set a budget in Milestone 3 to track utilization progress.
            </p>
          )}
        </Card>

        {trackIncome ? (
          <Card title="Recorded Income" subtitle={formatMonthLabel(activeMonth)}>
            <div
              className="tabular-nums"
              style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--status-success)' }}
            >
              {formatCurrency(monthlyIncome, currency)}
            </div>
            <p className="form-hint" style={{ marginTop: 6 }}>
              Net balance:{' '}
              <strong className="tabular-nums">
                {formatCurrency(monthlyIncome - budgetSummary.spent, currency)}
              </strong>
            </p>
          </Card>
        ) : (
          <Card title="Active Categories" subtitle="Spending distribution">
            <div className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 800 }}>
              {categoryBreakdown.length} / {state.categories.length}
            </div>
            <p className="form-hint" style={{ marginTop: 6 }}>
              Categories with activity this month
            </p>
          </Card>
        )}
      </div>

      {/* Charts + Recent Transactions */}
      <div className="grid-2">
        <Card
          title="Category-Wise Spending"
          subtitle={`Distribution for ${formatMonthLabel(activeMonth)}`}
        >
          <CategorySpendingChart data={categoryBreakdown} currency={currency} />
        </Card>

        <Card
          title="Recent Transactions"
          subtitle="Latest recorded expenses"
          action={
            <Link to="/transactions">
              <Button variant="ghost" size="sm">
                View All <ArrowRight size={14} />
              </Button>
            </Link>
          }
        >
          {recentTransactions.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No transactions this month"
              description="Tap Quick Add Expense to record your first transaction."
              action={
                <Button variant="primary" size="sm" onClick={() => setIsExpenseModalOpen(true)}>
                  <Plus size={15} /> Add Expense
                </Button>
              }
            />
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recentTransactions.map((expense) => {
                const cat = categoryById[expense.categoryId];
                return (
                  <div
                    key={expense.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-app)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.92rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {expense.description}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          marginTop: 3,
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>{formatDate(expense.date)}</span>
                        <span>·</span>
                        <span style={{ color: cat?.color || 'var(--text-secondary)', fontWeight: 600 }}>
                          {cat?.name || 'Others'}
                        </span>
                      </div>
                    </div>
                    <span className="tabular-nums" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatCurrency(expense.amount, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Smart Financial Observations Preview */}
      <Card
        title="Financial Observations"
        subtitle="Live observations calculated from your actual records"
        action={
          <Link to="/insights">
            <Button variant="ghost" size="sm">
              Insights Page <ArrowRight size={14} />
            </Button>
          </Link>
        }
      >
        {!insightsReport.hasEnoughData || insightsReport.insights.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            <Sparkles size={18} color="var(--brand-primary)" />
            <span>
              Record at least 2 expenses in {formatMonthLabel(activeMonth)} to unlock live spending observations.
            </span>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            {insightsReport.insights.slice(0, 3).map((item) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <TrendingUp
                  size={18}
                  style={{
                    flexShrink: 0,
                    marginTop: 2,
                    color:
                      item.tone === 'danger'
                        ? 'var(--status-danger)'
                        : item.tone === 'warning'
                        ? 'var(--status-warning)'
                        : 'var(--brand-primary)',
                  }}
                />
                <span>
                  <strong style={{ color: 'var(--text-primary)' }}>{item.title}:</strong>{' '}
                  {item.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ExpenseFormModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
      />
      <IncomeFormModal
        isOpen={isIncomeModalOpen}
        onClose={() => setIsIncomeModalOpen(false)}
      />
    </div>
  );
}
