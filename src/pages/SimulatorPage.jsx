import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext.jsx';
import {
  calculateBudgetSummary,
  calculateCategoryBreakdown,
  calculateMonthlyIncome,
} from '../services/financeCalculations.js';
import { getBudgetForMonth } from '../services/budgetService.js';
import { SIMULATOR_PRESETS, runFinancialSimulation } from '../services/simulatorService.js';
import { formatCurrency, formatMonthLabel } from '../utils/formatters.js';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';

export function SimulatorPage() {
  const { state, activeMonth } = useFinance();
  const currency = state.settings?.currency || 'INR';

  const currentBudget = useMemo(
    () => getBudgetForMonth(state.budgets, activeMonth),
    [state.budgets, activeMonth]
  );

  const budgetSummary = useMemo(
    () => calculateBudgetSummary(currentBudget, state.expenses, activeMonth),
    [currentBudget, state.expenses, activeMonth]
  );

  const categoryBreakdown = useMemo(
    () => calculateCategoryBreakdown(state.expenses, state.categories, activeMonth),
    [state.expenses, state.categories, activeMonth]
  );

  const recordedIncome = useMemo(
    () => calculateMonthlyIncome(state.incomes, activeMonth),
    [state.incomes, activeMonth]
  );

  // Local simulation controls — isolated from real app state
  const [categoryId, setCategoryId] = useState('food');
  const [categoryCutAmount, setCategoryCutAmount] = useState(500);
  const [totalReductionPercent, setTotalReductionPercent] = useState(0);
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState(2000);
  const [plannedPurchaseAmount, setPlannedPurchaseAmount] = useState(10000);
  const [horizonMonths, setHorizonMonths] = useState(6);
  const [simulatedIncomeInput, setSimulatedIncomeInput] = useState(
    String(recordedIncome || state.settings?.monthlyIncome || 0)
  );

  useEffect(() => {
    setSimulatedIncomeInput(String(recordedIncome || state.settings?.monthlyIncome || 0));
  }, [recordedIncome, state.settings?.monthlyIncome, activeMonth]);

  const selectedCategory =
    state.categories.find((c) => c.id === categoryId) || state.categories[0];
  const baselineCategorySpend =
    categoryBreakdown.find((c) => c.id === categoryId)?.amount || 0;

  const simulation = useMemo(
    () =>
      runFinancialSimulation({
        baselineMonthlySpend: budgetSummary.spent,
        baselineCategorySpend,
        selectedCategoryName: selectedCategory?.name || 'Category',
        monthlyBudgetLimit: budgetSummary.allocated,
        monthlyIncome: Number(simulatedIncomeInput || 0),
        categoryCutAmount: Number(categoryCutAmount || 0),
        totalReductionPercent: Number(totalReductionPercent || 0),
        monthlySavingsTarget: Number(monthlySavingsTarget || 0),
        plannedPurchaseAmount: Number(plannedPurchaseAmount || 0),
        horizonMonths,
      }),
    [
      budgetSummary.spent,
      budgetSummary.allocated,
      baselineCategorySpend,
      selectedCategory,
      simulatedIncomeInput,
      categoryCutAmount,
      totalReductionPercent,
      monthlySavingsTarget,
      plannedPurchaseAmount,
      horizonMonths,
    ]
  );

  const applyPreset = (preset) => {
    const next = preset.apply();
    setCategoryId(next.categoryId);
    setCategoryCutAmount(next.categoryCutAmount);
    setTotalReductionPercent(next.totalReductionPercent);
    setMonthlySavingsTarget(next.monthlySavingsTarget);
    setPlannedPurchaseAmount(next.plannedPurchaseAmount);
  };

  const resetControls = () => {
    setCategoryId('food');
    setCategoryCutAmount(0);
    setTotalReductionPercent(0);
    setMonthlySavingsTarget(0);
    setPlannedPurchaseAmount(0);
    setHorizonMonths(6);
    setSimulatedIncomeInput(String(recordedIncome || state.settings?.monthlyIncome || 0));
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">What-If Simulator</h1>
          <p className="page-subtitle">
            Test hypothetical decisions using your{' '}
            <strong>{formatMonthLabel(activeMonth)}</strong> baseline
          </p>
        </div>

        <Badge tone="success">
          <ShieldCheck size={13} />
          Sandbox · Real Data Untouched
        </Badge>
      </header>

      {/* Quick Presets */}
      <Card
        title="Quick Scenarios"
        subtitle="Try one-click scenarios or customize the controls below"
        action={
          <Button variant="ghost" size="sm" onClick={resetControls}>
            <RotateCcw size={14} /> Reset
          </Button>
        }
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {SIMULATOR_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              variant="secondary"
              size="sm"
              onClick={() => applyPreset(preset)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </Card>

      {/* Controls + Result KPIs */}
      <div className="grid-2">
        <Card
          title="Simulation Controls"
          subtitle="Adjust any hypothetical lever"
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label htmlFor="sim-category" className="form-label">
                  Category to Trim
                </label>
                <select
                  id="sim-category"
                  className="form-select"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {state.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <span className="form-hint">
                  Current spend: {formatCurrency(baselineCategorySpend, currency)}
                </span>
              </div>

              <div className="form-group">
                <label htmlFor="sim-cat-cut" className="form-label">
                  Reduce Category By ({currency})
                </label>
                <input
                  id="sim-cat-cut"
                  type="number"
                  min="0"
                  step="100"
                  className="form-input tabular-nums"
                  value={categoryCutAmount}
                  onChange={(e) => setCategoryCutAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="sim-pct-cut" className="form-label">
                  Reduce Remaining Total Spending By
                </label>
                <strong className="tabular-nums" style={{ color: 'var(--brand-primary)' }}>
                  {totalReductionPercent}%
                </strong>
              </div>
              <input
                id="sim-pct-cut"
                type="range"
                min="0"
                max="60"
                step="1"
                value={totalReductionPercent}
                onChange={(e) => setTotalReductionPercent(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--brand-primary)', minHeight: 32 }}
              />
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label htmlFor="sim-income" className="form-label">
                  Monthly Income Baseline ({currency})
                </label>
                <input
                  id="sim-income"
                  type="number"
                  min="0"
                  step="500"
                  className="form-input tabular-nums"
                  value={simulatedIncomeInput}
                  onChange={(e) => setSimulatedIncomeInput(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="sim-savings-goal" className="form-label">
                  Monthly Savings Target ({currency})
                </label>
                <input
                  id="sim-savings-goal"
                  type="number"
                  min="0"
                  step="500"
                  className="form-input tabular-nums"
                  value={monthlySavingsTarget}
                  onChange={(e) => setMonthlySavingsTarget(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label htmlFor="sim-purchase" className="form-label">
                  Planned Purchase ({currency})
                </label>
                <input
                  id="sim-purchase"
                  type="number"
                  min="0"
                  step="500"
                  className="form-input tabular-nums"
                  value={plannedPurchaseAmount}
                  onChange={(e) => setPlannedPurchaseAmount(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="sim-horizon" className="form-label">
                  Projection Horizon
                </label>
                <select
                  id="sim-horizon"
                  className="form-select"
                  value={horizonMonths}
                  onChange={(e) => setHorizonMonths(Number(e.target.value))}
                >
                  <option value={3}>3 Months</option>
                  <option value={6}>6 Months</option>
                  <option value={12}>12 Months</option>
                </select>
              </div>
            </div>
          </div>
        </Card>

        <div style={{ display: 'grid', gap: 14 }}>
          <div className="grid-2" style={{ gap: 14 }}>
            <Card title="Simulated Monthly Spend" subtitle="vs. actual baseline">
              <div className="tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                {formatCurrency(simulation.simulatedMonthlySpend, currency)}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                Baseline: {formatCurrency(simulation.baselineMonthlySpend, currency)} ·{' '}
                <strong style={{ color: 'var(--status-success)' }}>
                  -{formatCurrency(simulation.totalMonthlySpendingSaved, currency)}/mo
                </strong>
              </p>
            </Card>

            <Card title="Simulated Remaining Budget" subtitle="Monthly headroom">
              <div className="tabular-nums" style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                {simulation.simulatedRemainingBudget !== null
                  ? formatCurrency(simulation.simulatedRemainingBudget, currency)
                  : 'No Budget Set'}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                {simulation.baselineRemainingBudget !== null
                  ? `Baseline remaining: ${formatCurrency(simulation.baselineRemainingBudget, currency)}`
                  : 'Set a budget in Budgets to see headroom'}
              </p>
            </Card>
          </div>

          <Card
            title={`${simulation.horizonMonths}-Month Cumulative Savings`}
            subtitle="Projected outcome if repeated monthly"
            action={
              simulation.savingsTarget > 0 && (
                <Badge tone={simulation.meetsSavingsTarget ? 'success' : 'warning'}>
                  {simulation.meetsSavingsTarget ? 'Goal Achievable' : 'Below Target'}
                </Badge>
              )
            }
          >
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
              <span
                className="tabular-nums"
                style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--brand-primary)' }}
              >
                {formatCurrency(simulation.finalProjectedSavings, currency)}
              </span>
              <span className="form-hint">
                ({formatCurrency(Math.max(0, simulation.simulatedMonthlySurplus), currency)}/month)
              </span>
            </div>

            {simulation.savingsTarget > 0 && (
              <p style={{ marginTop: 8, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {simulation.meetsSavingsTarget ? (
                  <>
                    <CheckCircle2
                      size={15}
                      style={{
                        verticalAlign: 'text-bottom',
                        color: 'var(--status-success)',
                        marginRight: 6,
                      }}
                    />
                    Meets your {formatCurrency(simulation.savingsTarget, currency)}/mo goal with{' '}
                    <strong>{formatCurrency(simulation.savingsTargetGap, currency)}/mo</strong> extra
                    buffer.
                  </>
                ) : (
                  <>
                    Short by{' '}
                    <strong style={{ color: 'var(--status-warning)' }}>
                      {formatCurrency(Math.abs(simulation.savingsTargetGap), currency)}/mo
                    </strong>{' '}
                    to reach your {formatCurrency(simulation.savingsTarget, currency)}/mo target.
                  </>
                )}
              </p>
            )}
          </Card>

          {simulation.plannedPurchase > 0 && (
            <Card
              title={`Affordability: ${formatCurrency(simulation.plannedPurchase, currency)} Purchase`}
              subtitle="Based on simulated remaining budget & monthly surplus"
            >
              <div style={{ display: 'grid', gap: 8, fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <SlidersHorizontal size={16} color="var(--brand-primary)" />
                  <span>
                    {simulation.canAffordFromRemainingBudget ? (
                      <>
                        <strong style={{ color: 'var(--status-success)' }}>
                          Fits inside this month&apos;s simulated remaining budget
                        </strong>{' '}
                        ({formatCurrency(simulation.simulatedRemainingBudget, currency)} left).
                      </>
                    ) : simulation.monthsToAfford === null ? (
                      <strong style={{ color: 'var(--status-danger)' }}>
                        Not currently affordable — simulated monthly surplus is ₹0 or negative.
                      </strong>
                    ) : simulation.monthsToAfford === 1 ? (
                      <>
                        <strong style={{ color: 'var(--status-success)' }}>
                          Affordable within 1 month
                        </strong>{' '}
                        from your simulated monthly surplus (
                        {formatCurrency(simulation.simulatedMonthlySurplus, currency)}/mo).
                      </>
                    ) : (
                      <>
                        Takes{' '}
                        <strong style={{ color: 'var(--brand-primary)' }}>
                          {simulation.monthsToAfford} month(s)
                        </strong>{' '}
                        of saving {formatCurrency(simulation.simulatedMonthlySurplus, currency)}
                        /month to fund without exceeding your budget.
                      </>
                    )}
                  </span>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Cumulative Savings Projection Chart */}
      <Card
        title="Future Financial Trajectory"
        subtitle={`Cumulative projected savings over ${simulation.horizonMonths} months (Baseline vs. Simulated)`}
      >
        <div style={{ width: '100%', height: 270 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={simulation.projectionSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
              <Tooltip
                formatter={(val) => formatCurrency(val, currency)}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  color: 'var(--text-primary)',
                }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="baselineSavings"
                name="Baseline Cumulative"
                stroke="#64748b"
                fill="rgba(100, 116, 139, 0.15)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="simulatedSavings"
                name="Simulated Cumulative"
                stroke="#0f766e"
                fill="rgba(15, 118, 110, 0.2)"
                strokeWidth={2.5}
              />
              {simulation.savingsTarget > 0 && (
                <Area
                  type="monotone"
                  dataKey="targetSavings"
                  name="Savings Goal"
                  stroke="#d97706"
                  fill="none"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Transparent Calculations & Assumptions */}
      <Card title="Calculations &amp; Assumptions" subtitle="How these numbers were projected">
        <ul
          style={{
            margin: 0,
            paddingLeft: 18,
            display: 'grid',
            gap: 8,
            fontSize: '0.88rem',
            color: 'var(--text-secondary)',
          }}
        >
          {simulation.assumptions.map((line, index) => (
            <li key={index}>
              <Info
                size={14}
                style={{
                  verticalAlign: 'text-bottom',
                  color: 'var(--brand-primary)',
                  marginRight: 6,
                }}
              />
              {line}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
