/**
 * Formatting, date, and ID utility functions for PaisaIQ.
 * Uses Indian Numbering System (en-IN) and INR (₹) by default.
 */

const CURRENCY_LOCALE_MAP = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
};

/**
 * Formats a numeric amount into a localized currency string.
 * Example: formatCurrency(125000) -> "₹1,25,000"
 *
 * @param {number} amount
 * @param {string} currency
 * @param {{ showDecimals?: boolean }} options
 * @returns {string}
 */
export function formatCurrency(amount, currency = 'INR', options = {}) {
  const numericAmount = Number(amount);
  const safeAmount = Number.isFinite(numericAmount) ? numericAmount : 0;
  const locale = CURRENCY_LOCALE_MAP[currency] || 'en-IN';
  const showDecimals = options.showDecimals ?? !Number.isInteger(safeAmount);

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

/**
 * Returns today's date in local YYYY-MM-DD ISO format.
 * Using local calendar date prevents UTC timezone off-by-one bugs in IST (+05:30).
 */
export function getTodayISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Extracts the YYYY-MM month key from a YYYY-MM-DD ISO date string.
 */
export function getMonthKey(isoDate) {
  if (typeof isoDate !== 'string' || isoDate.length < 7) {
    return getTodayISO().slice(0, 7);
  }
  return isoDate.slice(0, 7);
}

/**
 * Formats a YYYY-MM month key into a readable label like "December 2026".
 */
export function formatMonthLabel(monthKey) {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    return monthKey;
  }
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/**
 * Formats a YYYY-MM-DD ISO date string into a friendly date like "05 Dec 2026".
 */
export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Generates a unique ID with a domain prefix (e.g. "txn_...", "bgt_...").
 */
export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

/**
 * Clamps a numeric percentage between 0 and 100 (or custom bounds).
 */
export function clampPercentage(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}
