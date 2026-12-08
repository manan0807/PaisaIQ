import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Info, Save } from 'lucide-react';
import { useFinance } from '../context/FinanceContext.jsx';
import {
  calculateCategoryBudgetProgress,
  findPreviousMonthBudget,
  getBudgetForMonth,
  validateBudgetInput,
} from '../services/budgetService.js';
import {
  calculateBudgetSummary,
  getAvailableMonths,
} from '../services/financeCalculations.js';
import { formatCurrency, formatMonthLabel, getMonthKey, getTodayISO } from '../utils/formatters.js';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { ProgressBar } from '../components/common/ProgressBar.jsx';

export function BudgetsPage() {
  const { state, activeMonth, setActiveMonth, saveMonthBudget } = useFinance();
  const currency = state.settings?.currency || 'INR';
  const currentMonthKey = getMonthKey(getTodayISO());

  const availableMonths = useMemo(
    () => getAvailableMonths(state, currentMonthKey),
    [state, currentMonthKey]
  );

  const savedBudget = useMemo(
    () => getBudgetForMonth(state.budgets, activeMonth),
    [state.budgets, activeMonth]
  );

  const previousBudgetRef = useMemo(
    () => findPreviousMonthBudget(state.budgets, activeMonth),
    [state.budgets, activeMonth]
  );

  // Local editable form state synced when activeMonth or savedBudget changes
  const [mode, setMode] = useState(savedBudget.mode);
  const [overallLimit, setOverallLimit] = useState(String(savedBudget.overallLimit || ''));
  const [categoryLimits, setCategoryLimits] = useState(() => {
    const initial = {};
    for (const cat of state.categories) {
      initial[cat.id] =
        savedBudget.categoryLimits?.[cat.id] !== undefined
          ? String(savedBudget.categoryLimits[cat.id])
          : '';
    }
    return initial;
  });
  const [errors, setErrors] = useState({});
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setMode(savedBudget.mode);
    setOverallLimit(savedBudget.overallLimit ? String(savedBudget.overallLimit) : '');
    const nextCatLimits = {};
    for (const cat of state.categories) {
      const val = savedBudget.categoryLimits?.[cat.id];
      nextCatLimits[cat.id] = val !== undefined && val > 0 ? String(val) : '';
    }
    setCategoryLimits(nextCatLimits);
    setErrors({});
    setSavedNotice(false);
  }, [activeMonth, savedBudget, state.categories]);

  // Live preview budget object so user sees real-time totals before & after saving
  const draftBudget = useMemo(() => {
    const parsedCatLimits = {};
    for (const cat of state.categories) {
      const val = Number(categoryLimits[cat.id] || 0);
      parsedCatLimits[cat.id] = Number.isFinite(val) && val > 0 ? val : 0;
    }
    return {
      mode,
      overallLimit: Number.isFinite(Number(overallLimit)) ? Math.max(0, Number(overallLimit)) : 0,
      categoryLimits: parsedCatLimits,
    };
  }, [mode, overallLimit, categoryLimits, state.categories]);

  const budgetSummary = useMemo(
    () => calculateBudgetSummary(draftBudget, state.expenses, activeMonth),
    [draftBudget, state.expenses, activeMonth]
  );

  const categoryProgress = useMemo(
    () =>
      calculateCategoryBudgetProgress(
        draftBudget,
        state.expenses,
        state.categories,
        activeMonth
      ),
    [draftBudget, state.expenses, state.categories, activeMonth]
  );

  const handleSave = (event) => {
    event.preventDefault();
    const validation = validateBudgetInput({
      mode,
      overallLimit: overallLimit === '' ? 0 : overallLimit,
      categoryLimits,
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    saveMonthBudget(activeMonth, validation.normalized);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleCopyPrevious = () => {
    if (!previousBudgetRef) return;
    const prev = previousBudgetRef.budget;
    setMode(prev.mode);
    setOverallLimit(prev.overallLimit ? String(prev.overallLimit) : '');
    const copiedCats = {};
    for (const cat of state.categories) {
      const val = prev.categoryLimits?.[cat.id];
      copiedCats[cat.id] = val ? String(val) : '';
    }
    setCategoryLimits(copiedCats);
    setErrors({});
    setSavedNotice(false);
  };

  const historicalRows = useMemo(
    () =>
      availableMonths.map((monthKey) => {
        const bgt = getBudgetForMonth(state.budgets, monthKey);
        const summary = calculateBudgetSummary(bgt, state.expenses, monthKey);
        return { monthKey, budget: bgt, summary };
      }),
    [availableMonths, state.budgets, state.expenses]
  );

  const summaryTone =
    budgetSummary.status === 'exceeded'
      ? 'danger'
      : budgetSummary.status === 'warning'
      ? 'warning'
      : 'healthy';

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Budgets</h1>
          <p className="page-subtitle">
            Manage spending limits for <strong>{formatMonthLabel(activeMonth)}</strong> without
            affecting past months
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <select
            aria-label="Select budget month"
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

          {previousBudgetRef && (
            <Button variant="secondary" onClick={handleCopyPrevious}>
              <Copy size={15} />
              Copy {formatMonthLabel(previousBudgetRef.monthKey)}
            </Button>
          )}
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="grid-kpi">
        <Card title="Allocated Budget" subtitle={`Mode: ${mode === 'category' ? 'Category-Wise' : 'Overall'}`}>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 800 }}>
            {formatCurrency(budgetSummary.allocated, currency)}
          </div>
          <p className="form-hint" style={{ marginTop: 6 }}>
            {mode === 'category'
              ? 'Sum of all category limits'
              : 'Single limit across all categories'}
          </p>
        </Card>

        <Card title="Spent This Month" subtitle={formatMonthLabel(activeMonth)}>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 800 }}>
            {formatCurrency(budgetSummary.spent, currency)}
          </div>
          <p className="form-hint" style={{ marginTop: 6 }}>
            Actual recorded expenses
          </p>
        </Card>

        <Card title={budgetSummary.status === 'exceeded' ? 'Over Budget By' : 'Remaining Budget'}>
          <div
            className="tabular-nums"
            style={{
              fontSize: '1.6rem',
              fontWeight: 800,
              color:
                budgetSummary.status === 'exceeded'
                  ? 'var(--status-danger)'
                  : 'var(--status-success)',
            }}
          >
            {budgetSummary.allocated === 0
              ? '—'
              : budgetSummary.status === 'exceeded'
              ? formatCurrency(budgetSummary.overBy, currency)
              : formatCurrency(budgetSummary.remaining, currency)}
          </div>
          <p className="form-hint" style={{ marginTop: 6 }}>
            {budgetSummary.allocated === 0
              ? 'Enter a limit below to track'
              : budgetSummary.status === 'exceeded'
              ? 'Exceeded monthly allocation'
              : 'Safe remaining headroom'}
          </p>
        </Card>

        <Card title="Utilization">
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span className="tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                {budgetSummary.allocated > 0 ? `${budgetSummary.rawUtilizationPercent}%` : '0%'}
              </span>
              {budgetSummary.allocated > 0 && (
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
              )}
            </div>
            <ProgressBar
              value={budgetSummary.utilizationPercent}
              tone={summaryTone}
              label="Monthly budget progress"
            />
          </div>
        </Card>
      </div>

      {/* Mode Selector + Budget Editor */}
      <Card
        title={`Configure ${formatMonthLabel(activeMonth)} Budget`}
        subtitle="Choose one budget strategy for this month"
        action={
          savedNotice && (
            <Badge tone="success">
              <Check size={13} /> Saved
            </Badge>
          )
        }
      >
        <form onSubmit={handleSave} style={{ display: 'grid', gap: 18 }}>
          {/* Strategy Switcher */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Button
              variant={mode === 'overall' ? 'primary' : 'secondary'}
              onClick={() => setMode('overall')}
            >
              A. Overall Monthly Budget
            </Button>
            <Button
              variant={mode === 'category' ? 'primary' : 'secondary'}
              onClick={() => setMode('category')}
            >
              B. Category-Wise Budgets
            </Button>
          </div>

          {/* Clear Anti-Double-Counting Explanation */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--status-info-soft)',
              color: 'var(--text-primary)',
              fontSize: '0.86rem',
            }}
          >
            <Info size={18} style={{ color: 'var(--status-info)', flexShrink: 0, marginTop: 2 }} />
            <div>
              {mode === 'overall' ? (
                <span>
                  <strong>Overall Mode:</strong> One single spending cap covers all categories
                  together. Category cards below still show how much you spent in each bucket for
                  visibility—nothing is double-counted.
                </span>
              ) : (
                <span>
                  <strong>Category-Wise Mode:</strong> Your total monthly budget equals the{' '}
                  <strong>sum of your category limits</strong> (
                  <strong className="tabular-nums">
                    {formatCurrency(budgetSummary.allocated, currency)}
                  </strong>
                  ). Category budgets are not added on top of an overall budget, preventing
                  double-counting.
                </span>
              )}
            </div>
          </div>

          {mode === 'overall' ? (
            <div className="form-group" style={{ maxWidth: 340 }}>
              <label htmlFor="overall-budget-input" className="form-label">
                Overall Monthly Limit ({currency})
              </label>
              <input
                id="overall-budget-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="100"
                className="form-input tabular-nums"
                placeholder="e.g., 12000"
                value={overallLimit}
                onChange={(e) => setOverallLimit(e.target.value)}
              />
              {errors.overallLimit && <span className="form-error">{errors.overallLimit}</span>}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                gap: 14,
              }}
            >
              {state.categories.map((cat) => (
                <div key={cat.id} className="form-group">
                  <label htmlFor={`cat-budget-${cat.id}`} className="form-label">
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: 9,
                        height: 9,
                        borderRadius: '9999px',
                        backgroundColor: cat.color,
                        marginRight: 7,
                      }}
                    />
                    {cat.name} ({currency})
                  </label>
                  <input
                    id={`cat-budget-${cat.id}`}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="100"
                    className="form-input tabular-nums"
                    placeholder="0"
                    value={categoryLimits[cat.id] ?? ''}
                    onChange={(e) =>
                      setCategoryLimits((prev) => ({
                        ...prev,
                        [cat.id]: e.target.value,
                      }))
                    }
                  />
                  {errors[`cat_${cat.id}`] && (
                    <span className="form-error">{errors[`cat_${cat.id}`]}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Button type="submit" variant="primary">
              <Save size={16} />
              Save {formatMonthLabel(activeMonth)} Budget
            </Button>
          </div>
        </form>
      </Card>

      {/* Per-Category Monitoring Cards */}
      <Card
        title="Category Monitoring"
        subtitle={
          mode === 'category'
            ? 'Allocated, spent, and remaining budget per category'
            : 'Actual spending by category under your overall monthly limit'
        }
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
            gap: 14,
          }}
        >
          {categoryProgress.map((item) => {
            const tone =
              item.status === 'exceeded'
                ? 'exceeded'
                : item.status === 'warning'
                ? 'warning'
                : 'healthy';

            return (
              <div
                key={item.id}
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-app)',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '9999px',
                        backgroundColor: item.color,
                      }}
                    />
                    <span>{item.name}</span>
                  </div>

                  {mode === 'category' && item.allocated > 0 && (
                    <Badge
                      tone={
                        item.status === 'exceeded'
                          ? 'danger'
                          : item.status === 'warning'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {item.rawUtilizationPercent}%
                    </Badge>
                  )}
                  {mode === 'category' && item.status === 'unbudgeted-spend' && (
                    <Badge tone="warning">No Limit Set</Badge>
                  )}
                </div>

                <div
                  className="tabular-nums"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.86rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>
                    Spent: <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(item.spent, currency)}</strong>
                  </span>
                  {mode === 'category' && (
                    <span>
                      Limit: <strong>{formatCurrency(item.allocated, currency)}</strong>
                    </span>
                  )}
                </div>

                {mode === 'category' && item.allocated > 0 && (
                  <>
                    <ProgressBar
                      value={item.utilizationPercent}
                      tone={tone}
                      label={`${item.name} budget progress`}
                    />
                    <div
                      className="tabular-nums"
                      style={{
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        color:
                          item.status === 'exceeded'
                            ? 'var(--status-danger)'
                            : 'var(--status-success)',
                      }}
                    >
                      {item.status === 'exceeded'
                        ? `Over by ${formatCurrency(item.overBy, currency)}`
                        : `Remaining: ${formatCurrency(item.remaining, currency)}`}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Historical Months Archive */}
      <Card
        title="Monthly Budget History"
        subtitle="Past months stay preserved when a new month begins"
      >
        <div style={{ display: 'grid', gap: 10 }}>
          {historicalRows.map(({ monthKey, budget, summary }) => (
            <div
              key={monthKey}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border:
                  monthKey === activeMonth
                    ? '1px solid var(--brand-primary)'
                    : '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-app)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <strong>{formatMonthLabel(monthKey)}</strong>
                <Badge>{budget.mode === 'category' ? 'Category-Wise' : 'Overall'}</Badge>
                {monthKey === currentMonthKey && <Badge tone="info">Current</Badge>}
              </div>

              <div
                className="tabular-nums"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 16,
                  fontSize: '0.88rem',
                }}
              >
                <span>
                  Allocated: <strong>{formatCurrency(summary.allocated, currency)}</strong>
                </span>
                <span>
                  Spent: <strong>{formatCurrency(summary.spent, currency)}</strong>
                </span>
                <span>
                  {summary.status === 'exceeded' ? 'Over: ' : 'Remaining: '}
                  <strong
                    style={{
                      color:
                        summary.status === 'exceeded'
                          ? 'var(--status-danger)'
                          : 'var(--status-success)',
                    }}
                  >
                    {summary.allocated > 0
                      ? formatCurrency(
                          summary.status === 'exceeded' ? summary.overBy : summary.remaining,
                          currency
                        )
                      : '—'}
                  </strong>
                </span>
                {monthKey !== activeMonth && (
                  <Button variant="ghost" size="sm" onClick={() => setActiveMonth(monthKey)}>
                    Inspect
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
