import { formatCurrency, formatMonthLabel, getMonthKey, getTodayISO } from '../utils/formatters.js';
import { calculateBudgetSummary, calculateCategoryBreakdown } from './financeCalculations.js';
import { calculateCategoryBudgetProgress, getBudgetForMonth } from './budgetService.js';

/**
 * Returns YYYY-MM shifted by `offsetMonths` (e.g., -1 for previous month).
 */
export function shiftMonthKey(monthKey, offsetMonths) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1 + offsetMonths, 1);
  return getMonthKey(getTodayISO(date));
}

/**
 * Returns the number of elapsed days in `monthKey` relative to `referenceDate`.
 * For completed past months, returns total days in that month.
 */
export function getElapsedDaysInMonth(monthKey, referenceDate = new Date()) {
  const [year, month] = monthKey.split('-').map(Number);
  const totalDays = new Date(year, month, 0).getDate();
  const currentMonthKey = getMonthKey(getTodayISO(referenceDate));

  if (monthKey < currentMonthKey) return totalDays;
  if (monthKey > currentMonthKey) return 1;
  return Math.max(1, referenceDate.getDate());
}

/**
 * Computes spending in two consecutive 7-day windows ending on `referenceDate`.
 */
export function computeWeeklyComparison(expenses, referenceDate = new Date()) {
  const endRecent = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const startRecent = new Date(endRecent);
  startRecent.setDate(endRecent.getDate() - 6);

  const endPrior = new Date(startRecent);
  endPrior.setDate(startRecent.getDate() - 1);
  const startPrior = new Date(endPrior);
  startPrior.setDate(endPrior.getDate() - 6);

  const recentStartStr = getTodayISO(startRecent);
  const recentEndStr = getTodayISO(endRecent);
  const priorStartStr = getTodayISO(startPrior);
  const priorEndStr = getTodayISO(endPrior);

  let recentTotal = 0;
  let recentCount = 0;
  let priorTotal = 0;
  let priorCount = 0;

  for (const exp of expenses) {
    if (!exp.date) continue;
    if (exp.date >= recentStartStr && exp.date <= recentEndStr) {
      recentTotal += Number(exp.amount || 0);
      recentCount += 1;
    } else if (exp.date >= priorStartStr && exp.date <= priorEndStr) {
      priorTotal += Number(exp.amount || 0);
      priorCount += 1;
    }
  }

  recentTotal = Math.round(recentTotal * 100) / 100;
  priorTotal = Math.round(priorTotal * 100) / 100;

  const diff = Math.round((recentTotal - priorTotal) * 100) / 100;
  const percentChange =
    priorTotal > 0 ? Math.round(((recentTotal - priorTotal) / priorTotal) * 1000) / 10 : null;

  return {
    recentTotal,
    recentCount,
    priorTotal,
    priorCount,
    diff,
    percentChange,
    hasComparisonData: recentCount + priorCount >= 2 && (recentTotal > 0 || priorTotal > 0),
  };
}

/**
 * Builds 4-week rolling buckets ending on `referenceDate` for chart visualization.
 */
export function buildFourWeekTrend(expenses, referenceDate = new Date()) {
  const buckets = [];
  for (let w = 3; w >= 0; w--) {
    const end = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - w * 7
    );
    const start = new Date(end);
    start.setDate(end.getDate() - 6);

    const startStr = getTodayISO(start);
    const endStr = getTodayISO(end);
    const total = expenses
      .filter((e) => e.date >= startStr && e.date <= endStr)
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);

    buckets.push({
      label: w === 0 ? 'Last 7d' : `${w * 7 + 1}-${(w + 1) * 7}d ago`,
      amount: Math.round(total * 100) / 100,
    });
  }
  return buckets;
}

/**
 * Finds unusual high-value transactions using a simple transparent median rule:
 * Requires >= 4 expenses in the month and flags amounts >= max(500, 2.5 * median).
 */
export function findUnusualTransactions(monthExpenses) {
  if (monthExpenses.length < 4) return { median: 0, outliers: [] };

  const sortedAmounts = monthExpenses.map((e) => Number(e.amount || 0)).sort((a, b) => a - b);
  const mid = Math.floor(sortedAmounts.length / 2);
  const median =
    sortedAmounts.length % 2 === 0
      ? (sortedAmounts[mid - 1] + sortedAmounts[mid]) / 2
      : sortedAmounts[mid];

  const threshold = Math.max(500, median * 2.5);
  const outliers = monthExpenses
    .filter((e) => Number(e.amount || 0) >= threshold)
    .sort((a, b) => Number(b.amount) - Number(a.amount));

  return {
    median: Math.round(median * 100) / 100,
    threshold: Math.round(threshold * 100) / 100,
    outliers,
  };
}

/**
 * Generates transparent, deterministic spending insights from real user records.
 */
export function generateSpendingInsights({
  state,
  activeMonth,
  referenceDate = new Date(),
}) {
  const currency = state.settings?.currency || 'INR';
  const expenses = state.expenses || [];
  const categories = state.categories || [];
  const monthExpenses = expenses.filter((e) => getMonthKey(e.date) === activeMonth);

  const prevMonth = shiftMonthKey(activeMonth, -1);
  const prevMonthExpenses = expenses.filter((e) => getMonthKey(e.date) === prevMonth);

  const totalSpent = Math.round(
    monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0) * 100
  ) / 100;
  const prevTotalSpent = Math.round(
    prevMonthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0) * 100
  ) / 100;

  const elapsedDays = getElapsedDaysInMonth(activeMonth, referenceDate);
  const avgDailySpend =
    monthExpenses.length > 0 ? Math.round((totalSpent / elapsedDays) * 100) / 100 : 0;

  const categoryBreakdown = calculateCategoryBreakdown(expenses, categories, activeMonth);
  const prevBreakdown = calculateCategoryBreakdown(expenses, categories, prevMonth);

  const topCategory = categoryBreakdown[0] || null;
  const weekly = computeWeeklyComparison(expenses, referenceDate);
  const weeklyTrendData = buildFourWeekTrend(expenses, referenceDate);
  const unusual = findUnusualTransactions(monthExpenses);

  const monthBudget = getBudgetForMonth(state.budgets, activeMonth);
  const budgetSummary = calculateBudgetSummary(monthBudget, expenses, activeMonth);
  const categoryProgress = calculateCategoryBudgetProgress(
    monthBudget,
    expenses,
    categories,
    activeMonth
  );

  // Build month-over-month category comparison data for charts
  const prevMap = Object.fromEntries(prevBreakdown.map((c) => [c.id, c.amount]));
  const currMap = Object.fromEntries(categoryBreakdown.map((c) => [c.id, c.amount]));
  const monthComparisonData = categories
    .map((cat) => ({
      name: cat.name,
      current: currMap[cat.id] || 0,
      previous: prevMap[cat.id] || 0,
    }))
    .filter((row) => row.current > 0 || row.previous > 0);

  const insights = [];

  // 1. Highest-spending category (requires >= 2 expenses)
  if (monthExpenses.length >= 2 && topCategory) {
    insights.push({
      id: 'top-category',
      tone: topCategory.sharePercent >= 50 ? 'warning' : 'info',
      title: `Highest spending: ${topCategory.name}`,
      message: `${topCategory.name} accounts for ${formatCurrency(
        topCategory.amount,
        currency
      )} (${topCategory.sharePercent}% of your ${formatMonthLabel(activeMonth)} total).`,
      formula: `${formatCurrency(topCategory.amount, currency)} ÷ ${formatCurrency(
        totalSpent,
        currency
      )} × 100 = ${topCategory.sharePercent}%`,
    });
  }

  // 2. Average daily spending (requires >= 2 expenses)
  if (monthExpenses.length >= 2) {
    insights.push({
      id: 'daily-average',
      tone: 'info',
      title: `Average daily spend: ${formatCurrency(avgDailySpend, currency)}/day`,
      message: `Based on ${formatCurrency(
        totalSpent,
        currency
      )} spent across ${elapsedDays} day(s) in ${formatMonthLabel(activeMonth)}.`,
      formula: `${formatCurrency(totalSpent, currency)} ÷ ${elapsedDays} day(s) = ${formatCurrency(
        avgDailySpend,
        currency
      )}/day`,
    });
  }

  // 3. Weekly spending comparison (requires >= 2 expenses in 14-day window)
  if (weekly.hasComparisonData) {
    if (weekly.percentChange !== null) {
      const direction = weekly.diff > 0 ? 'higher' : weekly.diff < 0 ? 'lower' : 'equal';
      insights.push({
        id: 'weekly-comparison',
        tone: weekly.percentChange > 20 ? 'warning' : weekly.percentChange < -10 ? 'success' : 'info',
        title:
          direction === 'equal'
            ? 'Weekly spending unchanged'
            : `Last 7 days spending is ${Math.abs(weekly.percentChange)}% ${direction}`,
        message: `You spent ${formatCurrency(
          weekly.recentTotal,
          currency
        )} in the last 7 days compared to ${formatCurrency(
          weekly.priorTotal,
          currency
        )} in the previous 7 days.`,
        formula: `(${formatCurrency(weekly.recentTotal, currency)} - ${formatCurrency(
          weekly.priorTotal,
          currency
        )}) ÷ ${formatCurrency(weekly.priorTotal, currency)}`,
      });
    } else if (weekly.recentTotal > 0) {
      insights.push({
        id: 'weekly-recent-only',
        tone: 'info',
        title: `Last 7 days: ${formatCurrency(weekly.recentTotal, currency)}`,
        message: `Recorded ${weekly.recentCount} expense(s) in the last 7 days with no spending in the prior 7-day window.`,
        formula: `Sum of expenses in the past 7 calendar days (${weekly.recentCount} entries)`,
      });
    }
  }

  // 4. Period-over-period monthly comparison (only when previous month also has expenses)
  if (monthExpenses.length >= 1 && prevMonthExpenses.length >= 1 && prevTotalSpent > 0) {
    const pct = Math.round(((totalSpent - prevTotalSpent) / prevTotalSpent) * 1000) / 10;
    const diff = totalSpent - prevTotalSpent;
    insights.push({
      id: 'month-comparison',
      tone: pct > 15 ? 'warning' : pct < 0 ? 'success' : 'info',
      title: `${formatMonthLabel(activeMonth)} vs. ${formatMonthLabel(prevMonth)}`,
      message:
        diff === 0
          ? `Spending matches ${formatMonthLabel(prevMonth)} at ${formatCurrency(totalSpent, currency)}.`
          : `Spending is ${Math.abs(pct)}% ${diff > 0 ? 'higher' : 'lower'} (${formatCurrency(
              Math.abs(diff),
              currency
            )} ${diff > 0 ? 'more' : 'less'}) than ${formatMonthLabel(prevMonth)}.`,
      formula: `${formatCurrency(totalSpent, currency)} vs. ${formatCurrency(
        prevTotalSpent,
        currency
      )} (${prevMonthExpenses.length} prior expenses)`,
    });
  }

  // 5. Overall & Category budget warnings
  if (budgetSummary.allocated > 0 && budgetSummary.rawUtilizationPercent >= 80) {
    insights.push({
      id: 'budget-warning',
      tone: budgetSummary.status === 'exceeded' ? 'danger' : 'warning',
      title:
        budgetSummary.status === 'exceeded'
          ? `Monthly budget exceeded (${budgetSummary.rawUtilizationPercent}%)`
          : `Approaching monthly budget limit (${budgetSummary.rawUtilizationPercent}%)`,
      message:
        budgetSummary.status === 'exceeded'
          ? `You exceeded your ${formatCurrency(
              budgetSummary.allocated,
              currency
            )} budget by ${formatCurrency(budgetSummary.overBy, currency)}.`
          : `Only ${formatCurrency(
              budgetSummary.remaining,
              currency
            )} remains out of your ${formatCurrency(budgetSummary.allocated, currency)} budget.`,
      formula: `${formatCurrency(budgetSummary.spent, currency)} ÷ ${formatCurrency(
        budgetSummary.allocated,
        currency
      )} × 100 = ${budgetSummary.rawUtilizationPercent}%`,
    });
  }

  if (monthBudget.mode === 'category') {
    for (const cat of categoryProgress) {
      if (cat.allocated > 0 && (cat.status === 'exceeded' || cat.status === 'warning')) {
        insights.push({
          id: `cat-budget-${cat.id}`,
          tone: cat.status === 'exceeded' ? 'danger' : 'warning',
          title:
            cat.status === 'exceeded'
              ? `${cat.name} budget exceeded`
              : `${cat.name} near budget limit (${cat.rawUtilizationPercent}%)`,
          message:
            cat.status === 'exceeded'
              ? `${cat.name} spending (${formatCurrency(
                  cat.spent,
                  currency
                )}) is ${formatCurrency(cat.overBy, currency)} over its ${formatCurrency(
                  cat.allocated,
                  currency
                )} limit.`
              : `${cat.name} has ${formatCurrency(cat.remaining, currency)} left of ${formatCurrency(
                  cat.allocated,
                  currency
                )}.`,
          formula: `Category spent ${formatCurrency(cat.spent, currency)} vs. limit ${formatCurrency(
            cat.allocated,
            currency
          )}`,
        });
      }
    }
  }

  // 6. Unusual spending spikes (requires >= 4 expenses in the month)
  if (unusual.outliers.length > 0) {
    const largest = unusual.outliers[0];
    insights.push({
      id: 'unusual-spike',
      tone: 'warning',
      title: `Unusual expense detected: ${largest.description}`,
      message: `${formatCurrency(
        largest.amount,
        currency
      )} is significantly higher than your typical ${formatMonthLabel(
        activeMonth
      )} transaction (median: ${formatCurrency(unusual.median, currency)}).`,
      formula: `Threshold rule: ≥ max(₹500, 2.5 × median ${formatCurrency(
        unusual.median,
        currency
      )}) = ${formatCurrency(unusual.threshold, currency)}`,
    });
  }

  return {
    hasEnoughData: monthExpenses.length >= 2 || weekly.hasComparisonData,
    expenseCount: monthExpenses.length,
    totalSpent,
    prevTotalSpent,
    avgDailySpend,
    elapsedDays,
    topCategory,
    weekly,
    weeklyTrendData,
    monthComparisonData,
    prevMonth,
    insights,
  };
}
