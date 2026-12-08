import { clampPercentage, getMonthKey } from '../utils/formatters.js';

/**
 * Retrieves the budget record for a specific YYYY-MM month,
 * or returns a safe unconfigured template without altering other months.
 */
export function getBudgetForMonth(budgets = {}, monthKey) {
  const existing = budgets?.[monthKey];
  if (existing) {
    return {
      mode: existing.mode === 'category' ? 'category' : 'overall',
      overallLimit: Math.max(0, Number(existing.overallLimit || 0)),
      categoryLimits: { ...(existing.categoryLimits || {}) },
      updatedAt: existing.updatedAt || null,
      isConfigured:
        existing.mode === 'category'
          ? Object.values(existing.categoryLimits || {}).some((v) => Number(v) > 0)
          : Number(existing.overallLimit || 0) > 0,
    };
  }

  return {
    mode: 'overall',
    overallLimit: 0,
    categoryLimits: {},
    updatedAt: null,
    isConfigured: false,
  };
}

/**
 * Finds the most recent month prior to `targetMonthKey` that has a configured budget.
 */
export function findPreviousMonthBudget(budgets = {}, targetMonthKey) {
  const earlierMonths = Object.keys(budgets)
    .filter((key) => /^\d{4}-\d{2}$/.test(key) && key < targetMonthKey)
    .sort((a, b) => b.localeCompare(a));

  for (const monthKey of earlierMonths) {
    const budget = getBudgetForMonth(budgets, monthKey);
    if (budget.isConfigured) {
      return { monthKey, budget };
    }
  }
  return null;
}

/**
 * Validates budget inputs before saving.
 * Prevents negative or NaN values and ensures consistent totals.
 */
export function validateBudgetInput({ mode, overallLimit, categoryLimits = {} }) {
  const errors = {};
  const normalizedMode = mode === 'category' ? 'category' : 'overall';

  if (normalizedMode === 'overall') {
    const num = Number(overallLimit);
    if (!Number.isFinite(num) || num < 0) {
      errors.overallLimit = 'Overall monthly budget must be 0 or greater.';
    } else if (num > 100000000) {
      errors.overallLimit = 'Budget exceeds the maximum supported limit.';
    }
  } else {
    for (const [catId, rawVal] of Object.entries(categoryLimits)) {
      const num = Number(rawVal === '' || rawVal === undefined ? 0 : rawVal);
      if (!Number.isFinite(num) || num < 0) {
        errors[`cat_${catId}`] = 'Category limit cannot be negative.';
      } else if (num > 100000000) {
        errors[`cat_${catId}`] = 'Limit exceeds maximum supported amount.';
      }
    }
  }

  const isValid = Object.keys(errors).length === 0;
  if (!isValid) {
    return { isValid: false, errors, normalized: null };
  }

  const cleanCategoryLimits = {};
  for (const [catId, rawVal] of Object.entries(categoryLimits)) {
    const num = Number(rawVal === '' || rawVal === undefined ? 0 : rawVal);
    cleanCategoryLimits[catId] = Math.round(Math.max(0, num) * 100) / 100;
  }

  return {
    isValid: true,
    errors: {},
    normalized: {
      mode: normalizedMode,
      overallLimit:
        normalizedMode === 'overall'
          ? Math.round(Math.max(0, Number(overallLimit || 0)) * 100) / 100
          : Math.round(Math.max(0, Number(overallLimit || 0)) * 100) / 100,
      categoryLimits: cleanCategoryLimits,
    },
  };
}

/**
 * Computes per-category allocated, spent, remaining, and status for a given month.
 */
export function calculateCategoryBudgetProgress(budget, expenses, categories, monthKey) {
  const monthExpenses = expenses.filter((expense) => getMonthKey(expense.date) === monthKey);
  const spentByCategory = {};

  for (const expense of monthExpenses) {
    const catId = expense.categoryId || 'others';
    spentByCategory[catId] = (spentByCategory[catId] || 0) + Number(expense.amount || 0);
  }

  return categories.map((category) => {
    const allocated =
      budget?.mode === 'category'
        ? Math.max(0, Number(budget.categoryLimits?.[category.id] || 0))
        : 0;
    const spent = Math.round((spentByCategory[category.id] || 0) * 100) / 100;
    const diff = Math.round((allocated - spent) * 100) / 100;

    let rawPct = 0;
    let status = 'unconfigured';

    if (allocated > 0) {
      rawPct = Math.round((spent / allocated) * 1000) / 10;
      if (spent > allocated) {
        status = 'exceeded';
      } else if (rawPct >= 80) {
        status = 'warning';
      } else {
        status = 'healthy';
      }
    } else if (spent > 0) {
      status = budget?.mode === 'category' ? 'unbudgeted-spend' : 'tracked';
    }

    return {
      id: category.id,
      name: category.name,
      color: category.color,
      allocated,
      spent,
      remaining: allocated > 0 ? Math.max(0, diff) : 0,
      overBy: allocated > 0 && diff < 0 ? Math.abs(diff) : 0,
      utilizationPercent: clampPercentage(rawPct),
      rawUtilizationPercent: rawPct,
      status,
    };
  });
}
