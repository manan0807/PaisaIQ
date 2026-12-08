import { describe, expect, it } from 'vitest';
import { runFinancialSimulation } from './simulatorService.js';

describe('simulatorService', () => {
  it('reduces category spend capped at baseline category spending', () => {
    const result = runFinancialSimulation({
      baselineMonthlySpend: 5000,
      baselineCategorySpend: 400,
      selectedCategoryName: 'Food',
      monthlyBudgetLimit: 6000,
      monthlyIncome: 15000,
      categoryCutAmount: 1000, // more than 400 spent in Food
      totalReductionPercent: 0,
      horizonMonths: 6,
    });

    expect(result.effectiveCategoryCut).toBe(400);
    expect(result.simulatedMonthlySpend).toBe(4600);
    expect(result.simulatedRemainingBudget).toBe(1400);
    expect(result.simulatedMonthlySurplus).toBe(10400);
  });

  it('applies percentage reduction sequentially after category cut', () => {
    const result = runFinancialSimulation({
      baselineMonthlySpend: 10000,
      baselineCategorySpend: 2000,
      categoryCutAmount: 2000,
      totalReductionPercent: 15, // 15% of remaining 8000 = 1200
      horizonMonths: 3,
    });

    expect(result.effectiveCategoryCut).toBe(2000);
    expect(result.percentageCutSavings).toBe(1200);
    expect(result.simulatedMonthlySpend).toBe(6800);
    expect(result.totalMonthlySpendingSaved).toBe(3200);
  });

  it('evaluates monthly savings targets and planned purchase affordability', () => {
    const result = runFinancialSimulation({
      baselineMonthlySpend: 8000,
      monthlyBudgetLimit: 10000,
      monthlyIncome: 12000,
      monthlySavingsTarget: 5000,
      plannedPurchaseAmount: 10000,
      totalReductionPercent: 25, // spend -> 6000, surplus -> 6000/mo
      horizonMonths: 6,
    });

    expect(result.simulatedMonthlySurplus).toBe(6000);
    expect(result.meetsSavingsTarget).toBe(true);
    expect(result.savingsTargetGap).toBe(1000);
    expect(result.canAffordFromRemainingBudget).toBe(false); // 4000 remaining < 10000
    expect(result.monthsToAfford).toBe(2); // ceil(10000 / 6000) = 2 months
    expect(result.finalProjectedSavings).toBe(36000); // 6000 * 6 months
  });

  it('handles zero or negative surplus gracefully when evaluating purchases', () => {
    const result = runFinancialSimulation({
      baselineMonthlySpend: 10000,
      monthlyIncome: 8000,
      plannedPurchaseAmount: 5000,
      horizonMonths: 6,
    });

    expect(result.simulatedMonthlySurplus).toBe(-2000);
    expect(result.monthsToAfford).toBeNull();
    expect(result.finalProjectedSavings).toBe(0);
  });
});
