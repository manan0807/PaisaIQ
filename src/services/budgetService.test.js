import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../data/defaultData.js';
import {
  calculateCategoryBudgetProgress,
  findPreviousMonthBudget,
  getBudgetForMonth,
  validateBudgetInput,
} from './budgetService.js';

describe('budgetService', () => {
  it('returns an unconfigured template when a month has no budget yet', () => {
    const budget = getBudgetForMonth({}, '2027-01');
    expect(budget.mode).toBe('overall');
    expect(budget.overallLimit).toBe(0);
    expect(budget.isConfigured).toBe(false);
  });

  it('finds the most recent earlier configured month for copying', () => {
    const budgets = {
      '2026-10': { mode: 'overall', overallLimit: 9000, categoryLimits: {} },
      '2026-11': { mode: 'category', overallLimit: 0, categoryLimits: { food: 4000 } },
      '2026-12': { mode: 'overall', overallLimit: 0, categoryLimits: {} },
    };
    const found = findPreviousMonthBudget(budgets, '2026-12');
    expect(found).not.toBeNull();
    expect(found.monthKey).toBe('2026-11');
    expect(found.budget.mode).toBe('category');
  });

  it('rejects negative budget inputs and normalizes valid inputs', () => {
    const invalidOverall = validateBudgetInput({ mode: 'overall', overallLimit: -500 });
    expect(invalidOverall.isValid).toBe(false);
    expect(invalidOverall.errors.overallLimit).toBeDefined();

    const invalidCategory = validateBudgetInput({
      mode: 'category',
      categoryLimits: { food: 2000, travel: -100 },
    });
    expect(invalidCategory.isValid).toBe(false);
    expect(invalidCategory.errors.cat_travel).toBeDefined();

    const validCategory = validateBudgetInput({
      mode: 'category',
      categoryLimits: { food: '3500', travel: '' },
    });
    expect(validCategory.isValid).toBe(true);
    expect(validCategory.normalized.categoryLimits.food).toBe(3500);
    expect(validCategory.normalized.categoryLimits.travel).toBe(0);
  });

  it('calculates per-category progress accurately without affecting other months', () => {
    const budget = {
      mode: 'category',
      categoryLimits: { food: 1000, travel: 500, shopping: 500 },
    };
    const expenses = [
      { id: '1', amount: 850, categoryId: 'food', date: '2026-12-03' },
      { id: '2', amount: 650, categoryId: 'travel', date: '2026-12-04' },
      { id: '3', amount: 400, categoryId: 'bills', date: '2026-12-05' },
      { id: '4', amount: 5000, categoryId: 'food', date: '2026-11-10' }, // different month
    ];

    const progress = calculateCategoryBudgetProgress(
      budget,
      expenses,
      DEFAULT_CATEGORIES,
      '2026-12'
    );

    const food = progress.find((c) => c.id === 'food');
    expect(food.allocated).toBe(1000);
    expect(food.spent).toBe(850);
    expect(food.remaining).toBe(150);
    expect(food.status).toBe('warning'); // 85% >= 80%

    const travel = progress.find((c) => c.id === 'travel');
    expect(travel.spent).toBe(650);
    expect(travel.overBy).toBe(150);
    expect(travel.status).toBe('exceeded');

    const bills = progress.find((c) => c.id === 'bills');
    expect(bills.spent).toBe(400);
    expect(bills.status).toBe('unbudgeted-spend');
  });
});
