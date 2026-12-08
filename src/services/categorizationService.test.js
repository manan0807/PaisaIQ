import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES, DEFAULT_KEYWORD_RULES } from '../data/defaultData.js';
import {
  deriveMerchantKeyForLearning,
  suggestCategory,
} from './categorizationService.js';

describe('categorizationService', () => {
  it('categorizes standard merchant examples accurately with high confidence', () => {
    const cases = [
      { description: "Domino's Pizza Dinner", expected: 'food' },
      { description: 'Delhi Metro Smart Card', expected: 'travel' },
      { description: 'Netflix Subscription', expected: 'entertainment' },
      { description: 'Amazon USB Cable', expected: 'shopping' },
    ];

    for (const testCase of cases) {
      const result = suggestCategory({
        description: testCase.description,
        keywordRules: DEFAULT_KEYWORD_RULES,
        merchantPreferences: {},
        categories: DEFAULT_CATEGORIES,
      });

      expect(result.categoryId).toBe(testCase.expected);
      expect(result.confidence).toBe('high');
      expect(result.needsConfirmation).toBe(false);
    }
  });

  it('prioritizes learned merchant preferences over default keyword rules', () => {
    const result = suggestCategory({
      description: 'Amazon Kindle Book Order',
      merchant: 'Amazon',
      keywordRules: DEFAULT_KEYWORD_RULES,
      merchantPreferences: { amazon: 'education' },
      categories: DEFAULT_CATEGORIES,
    });

    expect(result.categoryId).toBe('education');
    expect(result.reason).toBe('learned-merchant');
    expect(result.confidence).toBe('high');
  });

  it('requests confirmation with low confidence when no rule matches', () => {
    const result = suggestCategory({
      description: 'Paid Ravi for misc help',
      keywordRules: DEFAULT_KEYWORD_RULES,
      merchantPreferences: {},
      categories: DEFAULT_CATEGORIES,
    });

    expect(result.categoryId).toBe('others');
    expect(result.confidence).toBe('low');
    expect(result.needsConfirmation).toBe(true);
  });

  it('derives clean normalized merchant keys for learning', () => {
    expect(deriveMerchantKeyForLearning('Bought snacks', '  Blue Tokai  ')).toBe('blue tokai');
    expect(deriveMerchantKeyForLearning('Blue Tokai Coffee Roasters', '')).toBe('blue tokai');
  });
});
