import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  exportStateAsJSON,
  loadAppState,
  migrateAndValidateState,
  normalizeExpense,
  parseAndValidateImportJSON,
  saveAppState,
} from './storageService.js';

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

describe('storageService', () => {
  it('initializes with sample demo data when storage is empty', () => {
    const mockStorage = createMockStorage();
    const state = loadAppState(mockStorage);

    expect(state.schemaVersion).toBe(1);
    expect(state.isDemoData).toBe(true);
    expect(state.expenses.length).toBeGreaterThan(0);
    expect(mockStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('persists and reloads state cleanly', () => {
    const mockStorage = createMockStorage();
    const initial = loadAppState(mockStorage);
    const updated = { ...initial, isDemoData: false, expenses: [] };

    saveAppState(updated, mockStorage);
    const reloaded = loadAppState(mockStorage);

    expect(reloaded.isDemoData).toBe(false);
    expect(reloaded.expenses).toEqual([]);
  });

  it('rejects invalid expenses during normalization', () => {
    expect(normalizeExpense(null)).toBeNull();
    expect(normalizeExpense({ description: 'Coffee', amount: -50 })).toBeNull();
    expect(normalizeExpense({ description: '   ', amount: 100 })).toBeNull();

    const valid = normalizeExpense({
      id: 'txn_1',
      description: 'Metro Ride',
      amount: '45.5',
      categoryId: 'travel',
      date: '2026-12-05',
    });
    expect(valid).not.toBeNull();
    expect(valid.amount).toBe(45.5);
    expect(valid.categoryId).toBe('travel');
  });

  it('exports and validates imported JSON safely', () => {
    const mockStorage = createMockStorage();
    const state = loadAppState(mockStorage);
    const json = exportStateAsJSON(state);
    const imported = parseAndValidateImportJSON(json);

    expect(imported.expenses.length).toBe(state.expenses.length);
    expect(() => parseAndValidateImportJSON('not json')).toThrow('Invalid JSON file format.');
    expect(() => parseAndValidateImportJSON('{}')).toThrow(
      'This JSON file does not appear to be a valid PaisaIQ backup.'
    );
  });

  it('falls back safely when corrupted JSON is in storage', () => {
    const mockStorage = createMockStorage();
    mockStorage.setItem(STORAGE_KEY, '{corrupt');
    const state = loadAppState(mockStorage);

    expect(state.schemaVersion).toBe(1);
    expect(state.expenses).toEqual([]);
  });

  it('throws when migrateAndValidateState receives non-object', () => {
    expect(() => migrateAndValidateState(null)).toThrow();
  });

  it('preserves custom categories and user settings across export and import', () => {
    const mockStorage = createMockStorage();
    const state = loadAppState(mockStorage);
    const customized = {
      ...state,
      categories: [
        ...state.categories,
        { id: 'hostel', name: 'Hostel', color: '#0ea5e9', icon: 'Tag', isCustom: true },
      ],
      settings: {
        ...state.settings,
        currency: 'USD',
        monthStartDay: 5,
        trackIncome: false,
      },
    };

    const json = exportStateAsJSON(customized);
    const reimported = parseAndValidateImportJSON(json);

    expect(reimported.categories.some((c) => c.id === 'hostel' && c.isCustom)).toBe(true);
    expect(reimported.settings.currency).toBe('USD');
    expect(reimported.settings.monthStartDay).toBe(5);
    expect(reimported.settings.trackIncome).toBe(false);
  });
});
