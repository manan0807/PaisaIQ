import { clampPercentage, getMonthKey } from '../utils/formatters.js';

/**
 * Validates expense form inputs before saving.
 * Returns { isValid: boolean, errors: Record<string, string>, normalized: object | null }
 */
export function validateExpenseInput({ description, merchant = '', amount, date, categoryId }) {
  const errors = {};
  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  const cleanMerchant = typeof merchant === 'string' ? merchant.trim() : '';
  const numericAmount = Number(amount);

  if (!cleanDescription) {
    errors.description = 'Please enter a description for this expense.';
  } else if (cleanDescription.length > 120) {
    errors.description = 'Description must be 120 characters or fewer.';
  }

  if (amount === '' || amount === null || amount === undefined) {
    errors.amount = 'Please enter an amount.';
  } else if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    errors.amount = 'Amount must be a valid number greater than 0.';
  } else if (numericAmount > 100000000) {
    errors.amount = 'Amount exceeds the maximum supported limit.';
  }

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.date = 'Please select a valid date (YYYY-MM-DD).';
  } else {
    const [year, month, day] = date.split('-').map(Number);
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      errors.date = 'Please select a valid calendar date.';
    }
  }

  if (!categoryId || typeof categoryId !== 'string') {
    errors.categoryId = 'Please choose a category.';
  }

  const isValid = Object.keys(errors).length === 0;
  return {
    isValid,
    errors,
    normalized: isValid
      ? {
          description: cleanDescription,
          merchant: cleanMerchant,
          amount: Math.round(numericAmount * 100) / 100,
          date,
          categoryId,
        }
      : null,
  };
}

/**
 * Filters expenses by optional monthKey ('all' or 'YYYY-MM'), categoryId ('all' or id), and search query.
 */
export function filterExpenses(
  expenses,
  { monthKey = 'all', categoryId = 'all', searchQuery = '' } = {}
) {
  const query = searchQuery.trim().toLowerCase();

  return expenses.filter((expense) => {
    if (monthKey && monthKey !== 'all' && getMonthKey(expense.date) !== monthKey) {
      return false;
    }
    if (categoryId && categoryId !== 'all' && expense.categoryId !== categoryId) {
      return false;
    }
    if (query) {
      const descMatch = expense.description.toLowerCase().includes(query);
      const merchantMatch = (expense.merchant || '').toLowerCase().includes(query);
      if (!descMatch && !merchantMatch) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Sorts expenses cleanly without mutating the input array.
 */
export function sortExpenses(expenses, sortBy = 'date-desc') {
  const copy = [...expenses];
  copy.sort((a, b) => {
    if (sortBy === 'date-asc') {
      return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
    }
    if (sortBy === 'amount-desc') {
      return b.amount - a.amount || b.date.localeCompare(a.date);
    }
    if (sortBy === 'amount-asc') {
      return a.amount - b.amount || b.date.localeCompare(a.date);
    }
    // Default: date-desc
    return b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  return copy;
}

/**
 * Sums total expense amount for a given YYYY-MM month.
 */
export function calculateMonthlySpending(expenses, monthKey) {
  return expenses
    .filter((expense) => getMonthKey(expense.date) === monthKey)
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
}

/**
 * Sums total recorded income for a given YYYY-MM month.
 */
export function calculateMonthlyIncome(incomes = [], monthKey) {
  return incomes
    .filter((income) => getMonthKey(income.date) === monthKey)
    .reduce((sum, income) => sum + Number(income.amount || 0), 0);
}

/**
 * Groups expenses for a month into category totals sorted highest-first.
 */
export function calculateCategoryBreakdown(expenses, categories, monthKey) {
  const monthExpenses = expenses.filter((expense) => getMonthKey(expense.date) === monthKey);
  const totalSpent = monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const totalsByCategory = {};
  for (const expense of monthExpenses) {
    const catId = expense.categoryId || 'others';
    totalsByCategory[catId] = (totalsByCategory[catId] || 0) + Number(expense.amount || 0);
  }

  return categories
    .map((category) => {
      const amount = Math.round((totalsByCategory[category.id] || 0) * 100) / 100;
      const sharePercent = totalSpent > 0 ? Math.round((amount / totalSpent) * 1000) / 10 : 0;
      return {
        id: category.id,
        name: category.name,
        color: category.color,
        amount,
        sharePercent,
      };
    })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Computes monthly budget summary without double-counting:
 * - In 'overall' mode: allocated = overallLimit.
 * - In 'category' mode: allocated = sum of categoryLimits (category budgets ARE the total).
 */
export function calculateBudgetSummary(budget, expenses, monthKey) {
  const spent = Math.round(calculateMonthlySpending(expenses, monthKey) * 100) / 100;

  if (!budget) {
    return {
      mode: 'overall',
      allocated: 0,
      spent,
      remaining: 0,
      overBy: spent,
      utilizationPercent: 0,
      rawUtilizationPercent: 0,
      status: 'unconfigured',
    };
  }

  const mode = budget.mode === 'category' ? 'category' : 'overall';
  const allocated =
    mode === 'category'
      ? Object.values(budget.categoryLimits || {}).reduce(
          (sum, val) => sum + Math.max(0, Number(val || 0)),
          0
        )
      : Math.max(0, Number(budget.overallLimit || 0));

  if (allocated <= 0) {
    return {
      mode,
      allocated: 0,
      spent,
      remaining: 0,
      overBy: spent,
      utilizationPercent: 0,
      rawUtilizationPercent: 0,
      status: 'unconfigured',
    };
  }

  const diff = Math.round((allocated - spent) * 100) / 100;
  const rawPct = Math.round((spent / allocated) * 1000) / 10;
  const utilizationPercent = clampPercentage(rawPct);

  let status = 'healthy';
  if (spent > allocated) {
    status = 'exceeded';
  } else if (rawPct >= 80) {
    status = 'warning';
  }

  return {
    mode,
    allocated,
    spent,
    remaining: Math.max(0, diff),
    overBy: diff < 0 ? Math.abs(diff) : 0,
    utilizationPercent,
    rawUtilizationPercent: rawPct,
    status,
  };
}

/**
 * Returns sorted unique YYYY-MM month keys across expenses, incomes, budgets, and current month.
 */
export function getAvailableMonths(state, currentMonthKey) {
  const monthSet = new Set([currentMonthKey]);
  for (const expense of state.expenses || []) {
    if (expense.date) monthSet.add(getMonthKey(expense.date));
  }
  for (const income of state.incomes || []) {
    if (income.date) monthSet.add(getMonthKey(income.date));
  }
  for (const budgetMonth of Object.keys(state.budgets || {})) {
    monthSet.add(budgetMonth);
  }
  return Array.from(monthSet).sort((a, b) => b.localeCompare(a));
}
