import { suggestCategory } from './categorizationService.js';
import { getTodayISO } from '../utils/formatters.js';

const MONTH_MAP = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const HEADER_NOISE_REGEX =
  /(tax\s*invoice|invoice|receipt|bill\s*no|gstin|gst\s*no|fssai|phone|tel|mob|www\.|http|cash\s*memo|welcome|thank\s*you|date|time)/i;

const SUMMARY_LINE_REGEX =
  /(grand\s*total|net\s*total|total\s*amount|amount\s*payable|net\s*payable|amount\s*paid|balance\s*due|sub\s*total|subtotal|cgst|sgst|igst|gst|tax|discount|round\s*off|change|cash|upi|card)/i;

/**
 * Extracts a numeric amount from a text string (supports ₹, Rs., INR, commas).
 */
export function extractNumericAmounts(text) {
  if (!text) return [];
  // Remove currency prefixes like "Rs." before extracting numbers so the dot in "Rs." doesn't corrupt decimals
  const sanitized = text.replace(/(?:₹|rs\.?|inr)/gi, ' ');
  const matches = sanitized.match(/\b\d[\d,]*(?:\.\d{1,2})?\b/g);
  if (!matches) return [];

  return matches
    .map((raw) => Number(raw.replace(/,/g, '')))
    .filter((num) => Number.isFinite(num) && num > 0 && num < 1000000);
}

/**
 * Attempts to parse an Indian or ISO date from receipt text and return YYYY-MM-DD.
 */
export function parseReceiptDate(text) {
  if (!text) return null;

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(text);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const formatted = validateCalendarParts(Number(y), Number(m), Number(d));
    if (formatted) return formatted;
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY (standard Indian receipt format)
  const dmyMatch = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/.exec(text);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const formatted = validateCalendarParts(year, month, day);
    if (formatted) return formatted;
  }

  // 3. DD MMM YYYY (e.g., 05 Dec 2026)
  const textMonthMatch =
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s*(20\d{2})\b/i.exec(
      text
    );
  if (textMonthMatch) {
    const day = Number(textMonthMatch[1]);
    const month = Number(MONTH_MAP[textMonthMatch[2].toLowerCase()]);
    const year = Number(textMonthMatch[3]);
    const formatted = validateCalendarParts(year, month, day);
    if (formatted) return formatted;
  }

  return null;
}

function validateCalendarParts(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parses raw OCR receipt text into structured expense suggestions.
 */
export function parseReceiptText(
  rawText,
  { keywordRules = [], merchantPreferences = {}, categories = [] } = {}
) {
  const text = typeof rawText === 'string' ? rawText : '';
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      isReadable: false,
      merchant: '',
      description: '',
      amount: null,
      date: getTodayISO(),
      dateFoundInReceipt: false,
      items: [],
      categorySuggestion: {
        categoryId: 'others',
        confidence: 'low',
        needsConfirmation: true,
      },
      warnings: ['No readable text could be extracted from this image.'],
    };
  }

  // 1. Extract Merchant from top header lines
  let merchant = '';
  for (const line of lines.slice(0, 5)) {
    const lettersOnly = line.replace(/[^a-zA-Z]/g, '');
    if (lettersOnly.length < 3) continue;
    if (HEADER_NOISE_REGEX.test(line)) continue;
    merchant = line.replace(/[^a-zA-Z0-9'&., -]/g, '').trim();
    if (merchant) break;
  }

  // 2. Extract Total Amount (prioritize Grand Total / Net Payable / Total lines)
  let totalAmount = null;
  const totalPriorityPatterns = [
    /(?:grand\s*total|net\s*payable|amount\s*payable|total\s*payable|net\s*amount|total\s*due|amount\s*paid)/i,
    /\btotal\b/i,
  ];

  for (const pattern of totalPriorityPatterns) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (/(?:sub\s*total|subtotal|total\s*(?:items|qty|quantity|units))/i.test(line)) continue;
      if (pattern.test(line)) {
        const nums = extractNumericAmounts(line);
        if (nums.length > 0) {
          totalAmount = nums[nums.length - 1];
          break;
        }
      }
    }
    if (totalAmount !== null) break;
  }

  // Fallback: look for currency-prefixed amounts (₹ or Rs.) if no explicit "Total" line matched
  if (totalAmount === null) {
    const currencyAmounts = [];
    for (const line of lines) {
      if (/(?:₹|rs\.?|inr)\s*\d/i.test(line)) {
        const nums = extractNumericAmounts(line);
        currencyAmounts.push(...nums);
      }
    }
    if (currencyAmounts.length > 0) {
      totalAmount = Math.max(...currencyAmounts);
    }
  }

  // 3. Extract Date
  let parsedDate = null;
  for (const line of lines) {
    parsedDate = parseReceiptDate(line);
    if (parsedDate) break;
  }

  // 4. Extract Individual Line Items (best-effort)
  const items = [];
  for (const line of lines) {
    if (SUMMARY_LINE_REGEX.test(line) || HEADER_NOISE_REGEX.test(line)) continue;
    const itemMatch = /^([a-zA-Z][a-zA-Z0-9\s.&'/-]{1,45}?)\s+(?:\d+\s*[x×]\s*\d+(?:\.\d+)?\s+)?(?:₹|rs\.?|inr)?\s*(\d{1,5}(?:\.\d{1,2})?)$/i.exec(
      line
    );
    if (itemMatch) {
      const name = itemMatch[1].trim();
      const price = Number(itemMatch[2]);
      if (name.length >= 2 && Number.isFinite(price) && price > 0 && price < 100000) {
        items.push({ name, price });
      }
    }
  }

  const description = merchant
    ? `${merchant} Receipt`
    : items.length > 0
    ? `${items[0].name}${items.length > 1 ? ` + ${items.length - 1} more` : ''}`
    : 'Scanned Receipt Expense';

  const categorySuggestion = suggestCategory({
    description: `${merchant} ${items.map((i) => i.name).join(' ')}`.trim(),
    merchant,
    keywordRules,
    merchantPreferences,
    categories,
  });

  const warnings = [];
  if (!merchant) {
    warnings.push('Merchant name could not be detected cleanly — please enter or confirm it.');
  }
  if (totalAmount === null) {
    warnings.push('Total amount could not be detected — please enter the receipt total manually.');
  }
  if (!parsedDate) {
    warnings.push('Transaction date was not detected — defaulted to today; please verify.');
  }

  return {
    isReadable: Boolean(merchant || totalAmount !== null || items.length > 0),
    merchant,
    description,
    amount: totalAmount,
    date: parsedDate || getTodayISO(),
    dateFoundInReceipt: Boolean(parsedDate),
    items,
    categorySuggestion,
    warnings,
  };
}

/**
 * Checks if a candidate expense closely matches an existing expense (same date + same amount).
 * Returns the first matching expense or null.
 */
export function detectPotentialDuplicate(candidate, existingExpenses = []) {
  const candidateAmount = Number(candidate?.amount);
  const candidateDate = candidate?.date;
  if (!Number.isFinite(candidateAmount) || candidateAmount <= 0 || !candidateDate) {
    return null;
  }

  const normCandidateMerchant = (candidate.merchant || '').trim().toLowerCase();
  const normCandidateDesc = (candidate.description || '').trim().toLowerCase();

  for (const existing of existingExpenses) {
    if (existing.date !== candidateDate) continue;
    const amountDiff = Math.abs(Number(existing.amount) - candidateAmount);
    if (amountDiff > 1) continue;

    // Exact or near-exact date + amount match is a strong duplicate signal;
    // check merchant/description similarity if available.
    const existingText = `${existing.merchant || ''} ${existing.description || ''}`.toLowerCase();
    const hasMerchantOverlap =
      (normCandidateMerchant && existingText.includes(normCandidateMerchant)) ||
      (normCandidateDesc && existingText.includes(normCandidateDesc.split(' ')[0]));

    if (amountDiff === 0 || hasMerchantOverlap) {
      return existing;
    }
  }

  return null;
}
