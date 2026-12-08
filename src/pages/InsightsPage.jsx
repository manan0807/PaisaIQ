import { useMemo } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Info,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext.jsx';
import { getAvailableMonths } from '../services/financeCalculations.js';
import { generateSpendingInsights } from '../services/insightsService.js';
import { formatCurrency, formatMonthLabel, getMonthKey, getTodayISO } from '../utils/formatters.js';
import { Card } from '../components/common/Card.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';

export function InsightsPage() {
  const { state, activeMonth, setActiveMonth } = useFinance();
  const currency = state.settings?.currency || 'INR';
  const currentMonthKey = getMonthKey(getTodayISO());

  const availableMonths = useMemo(
    () => getAvailableMonths(state, currentMonthKey),
    [state, currentMonthKey]
  );

  const report = useMemo(
    () => generateSpendingInsights({ state, activeMonth }),
    [state, activeMonth]
  );

  const getToneIcon = (tone) => {
    if (tone === 'danger' || tone === 'warning') return AlertTriangle;
    if (tone === 'success') return CheckCircle2;
    return TrendingUp;
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Smart Insights</h1>
          <p className="page-subtitle">
            Transparent, rule-based observations for{' '}
            <strong>{formatMonthLabel(activeMonth)}</strong>
          </p>
        </div>

        <select
          aria-label="Select insights month"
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
      </header>

      {/* Transparency Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          padding: '12px 14px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          fontSize: '0.86rem',
          color: 'var(--text-secondary)',
        }}
      >
        <Info size={18} style={{ color: 'var(--brand-primary)', flexShrink: 0, marginTop: 2 }} />
        <span>
          All insights below are computed directly from your recorded transactions and budgets using
          transparent rules and formulas—never guessed or invented.
        </span>
      </div>

      {!report.hasEnoughData ? (
        <Card>
          <EmptyState
            icon={Sparkles}
            title="Not enough data for insights yet"
            description={`Record at least 2 expenses in ${formatMonthLabel(
              activeMonth
            )} to unlock daily averages, weekly comparisons, and anomaly detection.`}
          />
        </Card>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid-kpi">
            <Card title="Average Daily Spend" subtitle={`Over ${report.elapsedDays} day(s)`}>
              <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 800 }}>
                {formatCurrency(report.avgDailySpend, currency)}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                Total {formatCurrency(report.totalSpent, currency)} across {report.expenseCount}{' '}
                expense(s)
              </p>
            </Card>

            <Card title="Last 7 Days" subtitle={`${report.weekly.recentCount} expense(s)`}>
              <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 800 }}>
                {formatCurrency(report.weekly.recentTotal, currency)}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                Prior 7 days: {formatCurrency(report.weekly.priorTotal, currency)}
              </p>
            </Card>

            <Card title="Top Category" subtitle={formatMonthLabel(activeMonth)}>
              <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>
                {report.topCategory ? report.topCategory.name : '—'}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                {report.topCategory
                  ? `${formatCurrency(report.topCategory.amount, currency)} (${report.topCategory.sharePercent}%)`
                  : 'No categories yet'}
              </p>
            </Card>

            <Card
              title="Prior Month"
              subtitle={formatMonthLabel(report.prevMonth)}
            >
              <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 800 }}>
                {report.prevTotalSpent > 0
                  ? formatCurrency(report.prevTotalSpent, currency)
                  : 'No Data'}
              </div>
              <p className="form-hint" style={{ marginTop: 6 }}>
                {report.prevTotalSpent > 0
                  ? `Difference: ${formatCurrency(report.totalSpent - report.prevTotalSpent, currency)}`
                  : 'Add prior-month records to compare'}
              </p>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid-2">
            <Card
              title="4-Week Rolling Spend"
              subtitle="7-day spending buckets ending today"
            >
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.weeklyTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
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
                    <Bar dataKey="amount" name="Spent" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              title="Category Comparison"
              subtitle={`${formatMonthLabel(activeMonth)} vs. ${formatMonthLabel(report.prevMonth)}`}
            >
              {report.monthComparisonData.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No category comparison available"
                  description="Add expenses in consecutive months to compare category shifts."
                />
              ) : (
                <div style={{ width: '100%', height: 250 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.monthComparisonData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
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
                      <Bar
                        dataKey="current"
                        name={formatMonthLabel(activeMonth)}
                        fill="#0f766e"
                        radius={[5, 5, 0, 0]}
                      />
                      <Bar
                        dataKey="previous"
                        name={formatMonthLabel(report.prevMonth)}
                        fill="#94a3b8"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Detailed Rule-Based Observations */}
          <Card
            title={`Observations (${report.insights.length})`}
            subtitle="Each observation displays the exact rule used to compute it"
          >
            <div style={{ display: 'grid', gap: 12 }}>
              {report.insights.map((item) => {
                const Icon = getToneIcon(item.tone);
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-app)',
                      display: 'grid',
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                        <Icon
                          size={17}
                          style={{
                            color:
                              item.tone === 'danger'
                                ? 'var(--status-danger)'
                                : item.tone === 'warning'
                                ? 'var(--status-warning)'
                                : item.tone === 'success'
                                ? 'var(--status-success)'
                                : 'var(--brand-primary)',
                          }}
                        />
                        <span>{item.title}</span>
                      </div>
                      <Badge tone={item.tone}>
                        {item.tone === 'danger'
                          ? 'Alert'
                          : item.tone === 'warning'
                          ? 'Watch'
                          : item.tone === 'success'
                          ? 'Positive'
                          : 'Observation'}
                      </Badge>
                    </div>
                    <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                      {item.message}
                    </p>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <strong>Calculation:</strong> {item.formula}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
