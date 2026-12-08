import { describe, expect, it } from 'vitest';
import {
  clampPercentage,
  formatCurrency,
  formatDate,
  formatMonthLabel,
  getMonthKey,
  getTodayISO,
} from './formatters.js';

describe('formatters utility', () => {
  it('formats INR amounts using Indian numbering system', () => {
    expect(formatCurrency(125000)).toBe('₹1,25,000');
    expect(formatCurrency(549.5)).toBe('₹549.50');
    expect(formatCurrency(0)).toBe('₹0');
    expect(formatCurrency('invalid')).toBe('₹0');
  });

  it('extracts month key from ISO date strings', () => {
    expect(getMonthKey('2026-12-05')).toBe('2026-12');
    expect(formatMonthLabel('2026-12')).toBe('December 2026');
  });

  it('formats ISO date into readable Indian format', () => {
    expect(formatDate('2026-12-05')).toBe('05 Dec 2026');
  });

  it('formats local today ISO string in YYYY-MM-DD', () => {
    const sampleDate = new Date(2026, 11, 5); // Dec 5, 2026
    expect(getTodayISO(sampleDate)).toBe('2026-12-05');
  });

  it('clamps percentages safely between 0 and 100', () => {
    expect(clampPercentage(-10)).toBe(0);
    expect(clampPercentage(42.5)).toBe(42.5);
    expect(clampPercentage(180)).toBe(100);
    expect(clampPercentage(NaN)).toBe(0);
  });
});
