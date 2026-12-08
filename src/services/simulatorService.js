/**
 * Pure What-If Financial Simulator calculations for PaisaIQ.
 * Never mutates actual transactions, budgets, or persisted application state.
 */

export const SIMULATOR_PRESETS = [
  {
    id: 'cut-food-500',
    label: 'Reduce Food by ₹500',
    apply: () => ({
      categoryId: 'food',
      categoryCutAmount: 500,
      totalReductionPercent: 0,
      monthlySavingsTarget: 0,
      plannedPurchaseAmount: 0,
    }),
  },
  {
    id: 'save-2000-monthly',
    label: 'Save ₹2,000 / month',
    apply: () => ({
      categoryId: 'food',
      categoryCutAmount: 0,
      totalReductionPercent: 0,
      monthlySavingsTarget: 2000,
      plannedPurchaseAmount: 0,
    }),
  },
  {
    id: 'cut-total-15',
    label: 'Cut Total Spend by 15%',
    apply: () => ({
      categoryId: 'food',
      categoryCutAmount: 0,
      totalReductionPercent: 15,
      monthlySavingsTarget: 0,
      plannedPurchaseAmount: 0,
    }),
  },
  {
    id: 'afford-10000',
    label: 'Afford ₹10,000 Purchase?',
    apply: () => ({
      categoryId: 'food',
      categoryCutAmount: 0,
      totalReductionPercent: 10,
      monthlySavingsTarget: 2000,
      plannedPurchaseAmount: 10000,
    }),
  },
];

function sanitizeNonNegative(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
}

/**
 * Runs a deterministic financial projection from baseline month numbers and hypothetical adjustments.
 */
export function runFinancialSimulation({
  baselineMonthlySpend = 0,
  baselineCategorySpend = 0,
  selectedCategoryName = 'Food',
  monthlyBudgetLimit = 0,
  monthlyIncome = 0,
  categoryCutAmount = 0,
  totalReductionPercent = 0,
  monthlySavingsTarget = 0,
  plannedPurchaseAmount = 0,
  horizonMonths = 6,
}) {
  const baseSpend = sanitizeNonNegative(baselineMonthlySpend);
  const baseCatSpend = sanitizeNonNegative(baselineCategorySpend);
  const budgetLimit = sanitizeNonNegative(monthlyBudgetLimit);
  const income = sanitizeNonNegative(monthlyIncome);

  const requestedCatCut = sanitizeNonNegative(categoryCutAmount);
  // Cannot reduce a category's spending below ₹0
  const effectiveCategoryCut = Math.min(requestedCatCut, baseCatSpend);

  const pct = Math.min(80, sanitizeNonNegative(totalReductionPercent));
  const afterCatCutSpend = Math.max(0, baseSpend - effectiveCategoryCut);
  const percentageCutSavings = Math.round(((afterCatCutSpend * pct) / 100) * 100) / 100;

  const simulatedMonthlySpend =
    Math.round(Math.max(0, afterCatCutSpend - percentageCutSavings) * 100) / 100;
  const totalMonthlySpendingSaved =
    Math.round((baseSpend - simulatedMonthlySpend) * 100) / 100;

  // Budget remaining comparison
  const baselineRemainingBudget =
    budgetLimit > 0 ? Math.round((budgetLimit - baseSpend) * 100) / 100 : null;
  const simulatedRemainingBudget =
    budgetLimit > 0 ? Math.round((budgetLimit - simulatedMonthlySpend) * 100) / 100 : null;

  // Monthly cashflow / net savings capacity
  const hasIncome = income > 0;
  const baselineMonthlySurplus = hasIncome ? Math.round((income - baseSpend) * 100) / 100 : 0;
  const simulatedMonthlySurplus = hasIncome
    ? Math.round((income - simulatedMonthlySpend) * 100) / 100
    : totalMonthlySpendingSaved;

  const savingsTarget = sanitizeNonNegative(monthlySavingsTarget);
  const meetsSavingsTarget =
    savingsTarget > 0 ? simulatedMonthlySurplus >= savingsTarget : true;
  const savingsTargetGap =
    savingsTarget > 0 ? Math.round((simulatedMonthlySurplus - savingsTarget) * 100) / 100 : 0;

  // Planned purchase affordability analysis
  const purchase = sanitizeNonNegative(plannedPurchaseAmount);
  const effectiveMonthlyAccumulation = Math.max(
    0,
    hasIncome ? simulatedMonthlySurplus : totalMonthlySpendingSaved
  );
  const canAffordFromRemainingBudget =
    simulatedRemainingBudget !== null && simulatedRemainingBudget >= purchase;
  const canAffordFromMonthlySurplus =
    purchase > 0 ? effectiveMonthlyAccumulation >= purchase : true;

  const monthsToAfford =
    purchase <= 0
      ? 0
      : effectiveMonthlyAccumulation > 0
      ? Math.ceil(purchase / effectiveMonthlyAccumulation)
      : null;

  const safeHorizon = [3, 6, 12].includes(Number(horizonMonths)) ? Number(horizonMonths) : 6;
  const projectionSeries = [];

  for (let m = 1; m <= safeHorizon; m++) {
    const baselineCumulative = Math.round(Math.max(0, baselineMonthlySurplus) * m * 100) / 100;
    const simulatedCumulative = Math.round(Math.max(0, simulatedMonthlySurplus) * m * 100) / 100;
    projectionSeries.push({
      month: `Month ${m}`,
      baselineSavings: baselineCumulative,
      simulatedSavings: simulatedCumulative,
      targetSavings: savingsTarget > 0 ? Math.round(savingsTarget * m * 100) / 100 : 0,
    });
  }

  const finalProjectedSavings =
    projectionSeries[projectionSeries.length - 1]?.simulatedSavings || 0;

  const assumptions = [
    `Baseline monthly spending (${baseSpend}) is taken from your selected month's real expenses.`,
    requestedCatCut > 0
      ? `Category cut is applied to ${selectedCategoryName} first (capped at current ${selectedCategoryName} spend of ${baseCatSpend}, yielding ${effectiveCategoryCut} saved).`
      : 'No specific category reduction applied.',
    pct > 0
      ? `The ${pct}% across-the-board reduction is applied to remaining spend after any category cut (${afterCatCutSpend} × ${pct}% = ${percentageCutSavings}).`
      : 'No percentage spending cut applied.',
    hasIncome
      ? `Projected monthly savings uses Recorded Income (${income}) minus Simulated Monthly Spend (${simulatedMonthlySpend}) = ${simulatedMonthlySurplus}/month.`
      : 'No monthly income recorded for this month, so projected savings reflects only monthly expense reductions.',
    'Projections assume consistent monthly income and spending over the selected horizon and never alter your real data.',
  ];

  return {
    baselineMonthlySpend: baseSpend,
    simulatedMonthlySpend,
    effectiveCategoryCut,
    percentageCutSavings,
    totalMonthlySpendingSaved,
    budgetLimit,
    baselineRemainingBudget,
    simulatedRemainingBudget,
    hasIncome,
    monthlyIncome: income,
    baselineMonthlySurplus,
    simulatedMonthlySurplus,
    savingsTarget,
    meetsSavingsTarget,
    savingsTargetGap,
    plannedPurchase: purchase,
    canAffordFromRemainingBudget,
    canAffordFromMonthlySurplus,
    monthsToAfford,
    horizonMonths: safeHorizon,
    finalProjectedSavings,
    projectionSeries,
    assumptions,
  };
}
