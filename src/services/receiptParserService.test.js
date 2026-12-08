import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES, DEFAULT_KEYWORD_RULES } from '../data/defaultData.js';
import {
  detectPotentialDuplicate,
  parseReceiptDate,
  parseReceiptText,
} from './receiptParserService.js';

describe('receiptParserService', () => {
  it('parses Indian receipt text with Grand Total, items, date, and category', () => {
    const sampleOcr = `
      TAX INVOICE
      DOMINO'S PIZZA INDIA
      Date: 05/12/2026
      Margherita Medium 349.00
      Garlic Breadsticks 149.00
      Subtotal 498.00
      GST 5% 24.90
      Grand Total Rs. 522.90
      Thank you
    `;

    const parsed = parseReceiptText(sampleOcr, {
      keywordRules: DEFAULT_KEYWORD_RULES,
      merchantPreferences: {},
      categories: DEFAULT_CATEGORIES,
    });

    expect(parsed.isReadable).toBe(true);
    expect(parsed.merchant).toBe("DOMINO'S PIZZA INDIA");
    expect(parsed.amount).toBe(522.9);
    expect(parsed.date).toBe('2026-12-05');
    expect(parsed.dateFoundInReceipt).toBe(true);
    expect(parsed.items.length).toBe(2);
    expect(parsed.items[0]).toEqual({ name: 'Margherita Medium', price: 349 });
    expect(parsed.categorySuggestion.categoryId).toBe('food');
  });

  it('parses DD MMM YYYY and YYYY-MM-DD receipt dates', () => {
    expect(parseReceiptDate('Bill Date: 06 Dec 2026')).toBe('2026-12-06');
    expect(parseReceiptDate('Date 2026-11-28 19:40')).toBe('2026-11-28');
    expect(parseReceiptDate('Date 31/02/2026')).toBeNull(); // invalid calendar date
  });

  it('handles empty or unreadable receipt text gracefully', () => {
    const parsed = parseReceiptText('   ', {
      keywordRules: DEFAULT_KEYWORD_RULES,
      categories: DEFAULT_CATEGORIES,
    });

    expect(parsed.isReadable).toBe(false);
    expect(parsed.amount).toBeNull();
    expect(parsed.warnings.length).toBeGreaterThan(0);
    expect(parsed.categorySuggestion.confidence).toBe('low');
  });

  it('detects duplicate expenses matching date, amount, and merchant', () => {
    const existing = [
      {
        id: 'txn_1',
        description: "Domino's Pizza Dinner",
        merchant: "Domino's",
        amount: 549,
        date: '2026-12-05',
      },
    ];

    const duplicate = detectPotentialDuplicate(
      {
        description: "Domino's Receipt",
        merchant: "Domino's",
        amount: 549,
        date: '2026-12-05',
      },
      existing
    );
    expect(duplicate).not.toBeNull();
    expect(duplicate.id).toBe('txn_1');

    const nonDuplicate = detectPotentialDuplicate(
      {
        description: 'Metro Recharge',
        merchant: 'Metro',
        amount: 400,
        date: '2026-12-05',
      },
      existing
    );
    expect(nonDuplicate).toBeNull();
  });

  it('ignores Total Items / Qty lines when extracting receipt total amount', () => {
    const receipt = `
      DMART READY
      Total ₹1,250.00
      Total Items: 5
    `;
    const parsed = parseReceiptText(receipt, {
      keywordRules: DEFAULT_KEYWORD_RULES,
      categories: DEFAULT_CATEGORIES,
    });
    expect(parsed.amount).toBe(1250);
  });
});
