import {
  DEFAULT_CATEGORIES,
  DEFAULT_KEYWORD_RULES,
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
  createDemoState,
  createEmptyState,
} from '../data/defaultData.js';
import { getMonthKey, getTodayISO } from '../utils/formatters.js';

export const STORAGE_KEY = 'paisaiq_app_state_v1';

/**
 * Resolves a safe storage interface (browser localStorage or an in-memory fallback).
 */
function getDefaultStorage() {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * Validates and normalizes a single expense record.
 * Returns null if the record lacks valid mandatory fields.
 */
export function normalizeExpense(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  if (!description) return null;

  const date =
    typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
      ? raw.date
      : getTodayISO();

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `txn_${Date.now()}`,
    description,
    merchant: typeof raw.merchant === 'string' ? raw.merchant.trim() : '',
    amount: Math.round(amount * 100) / 100,
    categoryId: typeof raw.categoryId === 'string' && raw.categoryId ? raw.categoryId : 'others',
    date,
    source: raw.source === 'ocr' ? 'ocr' : 'manual',
    confidence: ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'high',
    items: Array.isArray(raw.items) ? raw.items : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    syncStatus: raw.syncStatus === 'synced' ? 'synced' : 'local',
  };
}

/**
 * Ensures any loaded or imported state matches the current schema version
 * and contains all expected top-level keys.
 */
export function migrateAndValidateState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    throw new Error('Invalid state payload: expected a JSON object.');
  }

  const base = createEmptyState();
  const validCategories =
    Array.isArray(rawState.categories) && rawState.categories.length > 0
      ? rawState.categories.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
      : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

  const validRules = Array.isArray(rawState.keywordRules)
    ? rawState.keywordRules.filter(
        (r) => r && typeof r.keyword === 'string' && typeof r.categoryId === 'string'
      )
    : DEFAULT_KEYWORD_RULES.map((r) => ({ ...r }));

  const validExpenses = Array.isArray(rawState.expenses)
    ? rawState.expenses.map(normalizeExpense).filter(Boolean)
    : [];

  const validIncomes = Array.isArray(rawState.incomes)
    ? rawState.incomes.filter(
        (inc) =>
          inc &&
          typeof inc.id === 'string' &&
          Number.isFinite(Number(inc.amount)) &&
          Number(inc.amount) > 0
      )
    : [];

  const rawBudgets = rawState.budgets && typeof rawState.budgets === 'object' ? rawState.budgets : {};
  const currentMonth = getMonthKey(getTodayISO());
  const normalizedBudgets = {};

  for (const [monthKey, budget] of Object.entries(rawBudgets)) {
    if (!/^\d{4}-\d{2}$/.test(monthKey) || !budget || typeof budget !== 'object') continue;
    normalizedBudgets[monthKey] = {
      mode: budget.mode === 'category' ? 'category' : 'overall',
      overallLimit: Number.isFinite(Number(budget.overallLimit)) ? Math.max(0, Number(budget.overallLimit)) : 0,
      categoryLimits:
        budget.categoryLimits && typeof budget.categoryLimits === 'object'
          ? Object.fromEntries(
              Object.entries(budget.categoryLimits).map(([catId, val]) => [
                catId,
                Number.isFinite(Number(val)) ? Math.max(0, Number(val)) : 0,
              ])
            )
          : {},
      updatedAt: typeof budget.updatedAt === 'string' ? budget.updatedAt : new Date().toISOString(),
    };
  }

  if (!normalizedBudgets[currentMonth]) {
    normalizedBudgets[currentMonth] = base.budgets[currentMonth];
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    isDemoData: Boolean(rawState.isDemoData),
    updatedAt: typeof rawState.updatedAt === 'string' ? rawState.updatedAt : new Date().toISOString(),
    syncStatus: rawState.syncStatus === 'synced' ? 'synced' : 'local',
    categories: validCategories,
    keywordRules: validRules,
    merchantPreferences:
      rawState.merchantPreferences && typeof rawState.merchantPreferences === 'object'
        ? { ...rawState.merchantPreferences }
        : {},
    expenses: validExpenses,
    incomes: validIncomes,
    budgets: normalizedBudgets,
    receiptScans: Array.isArray(rawState.receiptScans) ? rawState.receiptScans : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(rawState.settings && typeof rawState.settings === 'object' ? rawState.settings : {}),
    },
  };
}

/**
 * Loads the persisted state from storage.
 * On first launch (when storage is empty), initializes with sample demo data
 * clearly marked with `isDemoData: true` so the user can clear it anytime.
 */
export function loadAppState(storage = getDefaultStorage()) {
  if (!storage) {
    return createDemoState();
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      const initialDemo = createDemoState();
      saveAppState(initialDemo, storage);
      return initialDemo;
    }
    const parsed = JSON.parse(raw);
    return migrateAndValidateState(parsed);
  } catch (error) {
    console.warn('[PaisaIQ] Failed to parse stored state, falling back safely:', error);
    return createEmptyState();
  }
}

/**
 * Persists the application state to storage with updated timestamp.
 */
export function saveAppState(state, storage = getDefaultStorage()) {
  const nextState = {
    ...state,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (error) {
      console.error('[PaisaIQ] Unable to write to localStorage:', error);
      throw new Error('Failed to save data locally. Browser storage may be full or restricted.');
    }
  }

  return nextState;
}

/**
 * Exports the entire application state as a formatted JSON string.
 */
export function exportStateAsJSON(state) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'PaisaIQ',
      ...state,
    },
    null,
    2
  );
}

/**
 * Parses and validates an imported JSON string.
 * Throws a descriptive error if the file is malformed or incompatible.
 */
export function parseAndValidateImportJSON(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    throw new Error('The selected file is empty.');
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON file format.');
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.expenses)) {
    throw new Error('This JSON file does not appear to be a valid PaisaIQ backup.');
  }

  return migrateAndValidateState(parsed);
}
