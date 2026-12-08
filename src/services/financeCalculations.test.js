import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../data/defaultData.js';
import {
  calculateBudgetSummary,
  calculateCategoryBreakdown,
  calculateMonthlyIncome,
  calculateMonthlySpending,
  filterExpenses,
  getAvailableMonths,
  sortExpenses,
  validateExpenseInput,
} from './financeCalculations.js';

const SAMPLE_EXPENSES = [
  {
    id: '1',
    description: "Domino's Pizza",
    merchant: "Domino's",
    amount: 500,
    categoryId: 'food',
    date: '2026-12-03',
    createdAt: '2026-12-03T10:00:00Z',
  },
  {
    id: '2',
    description: 'Metro Card',
    merchant: 'Metro',
    amount: 300,
    categoryId: 'travel',
    date: '2026-12-05',
    createdAt: '2026-12-05T10:00:00Z',
  },
  {
    id: '3',
    description: 'Swiggy Lunch',
    merchant: 'Swiggy',
    amount: 200,
    categoryId: 'food',
    date: '2026-12-04',
    createdAt: '2026-12-04T10:00:00Z',
  },
  {
    id: '4',
    description: 'November Rent',
    merchant: 'Landlord',
    amount: 6000,
    categoryId: 'bills',
    date: '2026-11-02',
    createdAt: '2026-11-02T10:00:00Z',
  },
];

describe('financeCalculations', () => {
  it('validates expense inputs and rejects invalid amounts and dates', () => {
    const invalid = validateExpenseInput({
      description: '  ',
      amount: -25,
      date: '2026-02-30',
      categoryId: '',
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.description).toBeDefined();
    expect(invalid.errors.amount).toBeDefined();
    expect(invalid.errors.date).toBeDefined();
    expect(invalid.errors.categoryId).toBeDefined();

    const valid = validateExpenseInput({
      description: '  Chai & Samosa ',
      merchant: 'Tapri',
      amount: '45.50',
      date: '2026-12-05',
      categoryId: 'food',
    });
    expect(valid.isValid).toBe(true);
    expect(valid.normalized).toEqual({
      description: 'Chai & Samosa',
      merchant: 'Tapri',
      amount: 45.5,
      date: '2026-12-05',
      categoryId: 'food',
    });
  });

  it('filters expenses by month, category, and search query', () => {
    const decFood = filterExpenses(SAMPLE_EXPENSES, {
      monthKey: '2026-12',
      categoryId: 'food',
    });
    expect(decFood).toHaveLength(2);

    const searchDomino = filterExpenses(SAMPLE_EXPENSES, {
      searchQuery: 'domino',
    });
    expect(searchDomino).toHaveLength(1);
    expect(searchDomino[0].id).toBe('1');
  });

  it('sorts expenses by date and amount accurately', () => {
    const newestFirst = sortExpenses(SAMPLE_EXPENSES, 'date-desc');
    expect(newestFirst[0].id).toBe('2');

    const highestFirst = sortExpenses(SAMPLE_EXPENSES, 'amount-desc');
    expect(highestFirst[0].id).toBe('4');
  });

  it('computes monthly spending and category breakdown', () => {
    expect(calculateMonthlySpending(SAMPLE_EXPENSES, '2026-12')).toBe(1000);

    const breakdown = calculateCategoryBreakdown(SAMPLE_EXPENSES, DEFAULT_CATEGORIES, '2026-12');
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].id).toBe('food');
    expect(breakdown[0].amount).toBe(700);
    expect(breakdown[0].sharePercent).toBe(70);
    expect(breakdown[1].id).toBe('travel');
    expect(breakdown[1].amount).toBe(300);
    expect(breakdown[1].sharePercent).toBe(30);
  });

  it('computes budget summary cleanly in overall and category modes', () => {
    const overallHealthy = calculateBudgetSummary(
      { mode: 'overall', overallLimit: 2000 },
      SAMPLE_EXPENSES,
      '2026-12'
    );
    expect(overallHealthy.allocated).toBe(2000);
    expect(overallHealthy.spent).toBe(1000);
    expect(overallHealthy.remaining).toBe(1000);
    expect(overallHealthy.rawUtilizationPercent).toBe(50);
    expect(overallHealthy.status).toBe('healthy');

    const categoryExceeded = calculateBudgetSummary(
      {
        mode: 'category',
        overallLimit: 99999, // Must be ignored when mode === 'category'
        categoryLimits: { food: 500, travel: 300 },
      },
      SAMPLE_EXPENSES,
      '2026-12'
    );
    expect(categoryExceeded.allocated).toBe(800);
    expect(categoryExceeded.spent).toBe(1000);
    expect(categoryExceeded.remaining).toBe(0);
    expect(categoryExceeded.overBy).toBe(200);
    expect(categoryExceeded.status).toBe('exceeded');
  });

  it('computes monthly income and unique sorted months', () => {
    const incomes = [
      { id: 'i1', amount: 15000, date: '2026-12-01' },
      { id: 'i2', amount: 5000, date: '2026-12-04' },
    ];
    expect(calculateMonthlyIncome(incomes, '2026-12')).toBe(20000);

    const months = getAvailableMonths(
      { expenses: SAMPLE_EXPENSES, incomes, budgets: { '2026-10': {} } },
      '2026-12'
    );
    expect(months).toEqual(['2026-12', '2026-11', '2026-10']);
  });
});
