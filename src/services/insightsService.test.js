import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from '../data/defaultData.js';
import {
  computeWeeklyComparison,
  findUnusualTransactions,
  generateSpendingInsights,
} from './insightsService.js';

describe('insightsService', () => {
  it('withholds insights when insufficient data exists', () => {
    const emptyState = {
      categories: DEFAULT_CATEGORIES,
      expenses: [{ id: '1', description: 'Tea', amount: 20, categoryId: 'food', date: '2026-12-05' }],
      budgets: {},
      settings: DEFAULT_SETTINGS,
    };

    const report = generateSpendingInsights({
      state: emptyState,
      activeMonth: '2026-12',
      referenceDate: new Date(2026, 11, 5),
    });

    expect(report.hasEnoughData).toBe(false);
    expect(report.insights).toEqual([]);
  });

  it('compares consecutive 7-day windows accurately', () => {
    const expenses = [
      { id: '1', amount: 600, date: '2026-12-04' }, // recent 7d
      { id: '2', amount: 400, date: '2026-12-01' }, // recent 7d (Nov 29..Dec 5)
      { id: '3', amount: 500, date: '2026-11-25' }, // prior 7d (Nov 22..Nov 28)
    ];

    const weekly = computeWeeklyComparison(expenses, new Date(2026, 11, 5));
    expect(weekly.recentTotal).toBe(1000);
    expect(weekly.priorTotal).toBe(500);
    expect(weekly.percentChange).toBe(100);
    expect(weekly.hasComparisonData).toBe(true);
  });

  it('detects unusual high-value outliers using the median threshold rule', () => {
    const monthExpenses = [
      { id: '1', description: 'Coffee', amount: 100 },
      { id: '2', description: 'Metro', amount: 120 },
      { id: '3', description: 'Lunch', amount: 140 },
      { id: '4', description: 'Phone Repair', amount: 2500 },
    ];

    const result = findUnusualTransactions(monthExpenses);
    expect(result.median).toBe(130);
    expect(result.outliers).toHaveLength(1);
    expect(result.outliers[0].id).toBe('4');
  });

  it('generates daily average, top category, month comparison, and budget warnings', () => {
    const state = {
      categories: DEFAULT_CATEGORIES,
      expenses: [
        { id: '1', description: 'Swiggy', amount: 900, categoryId: 'food', date: '2026-12-02' },
        { id: '2', description: 'Metro', amount: 100, categoryId: 'travel', date: '2026-12-04' },
        { id: '3', description: 'Zomato', amount: 500, categoryId: 'food', date: '2026-11-10' },
      ],
      budgets: {
        '2026-12': {
          mode: 'overall',
          overallLimit: 1100,
          categoryLimits: {},
        },
      },
      settings: DEFAULT_SETTINGS,
    };

    const report = generateSpendingInsights({
      state,
      activeMonth: '2026-12',
      referenceDate: new Date(2026, 11, 5), // 5 elapsed days
    });

    expect(report.hasEnoughData).toBe(true);
    expect(report.avgDailySpend).toBe(200); // 1000 / 5
    expect(report.topCategory.id).toBe('food');

    const ids = report.insights.map((i) => i.id);
    expect(ids).toContain('top-category');
    expect(ids).toContain('daily-average');
    expect(ids).toContain('month-comparison');
    expect(ids).toContain('budget-warning'); // 1000 / 1100 = 90.9% >= 80%
  });
});
