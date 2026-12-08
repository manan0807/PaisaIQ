import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createDemoState, createEmptyState } from '../data/defaultData.js';
import { loadAppState, saveAppState } from '../services/storageService.js';
import { generateId, getMonthKey, getTodayISO } from '../utils/formatters.js';

const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const [state, setState] = useState(() => loadAppState());
  const [activeMonth, setActiveMonth] = useState(() => getMonthKey(getTodayISO()));
  const [storageError, setStorageError] = useState(null);

  // Persist every state change through the centralized storageService
  useEffect(() => {
    try {
      saveAppState(state);
      setStorageError(null);
    } catch (error) {
      setStorageError(error.message);
    }
  }, [state]);

  const addExpense = useCallback((expenseInput) => {
    const nowIso = new Date().toISOString();
    const newExpense = {
      id: generateId('txn'),
      description: expenseInput.description.trim(),
      merchant: (expenseInput.merchant || '').trim(),
      amount: Math.round(Number(expenseInput.amount) * 100) / 100,
      categoryId: expenseInput.categoryId || 'others',
      date: expenseInput.date,
      source: expenseInput.source === 'ocr' ? 'ocr' : 'manual',
      confidence: expenseInput.confidence || 'high',
      items: expenseInput.items,
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    };

    setState((prev) => ({
      ...prev,
      expenses: [newExpense, ...prev.expenses],
    }));
    setActiveMonth(getMonthKey(newExpense.date));
    return newExpense;
  }, []);

  const updateExpense = useCallback((expenseId, updates) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((expense) =>
        expense.id === expenseId
          ? {
              ...expense,
              ...updates,
              amount: Math.round(Number(updates.amount ?? expense.amount) * 100) / 100,
              updatedAt: nowIso,
              syncStatus: 'local',
            }
          : expense
      ),
    }));
  }, []);

  const deleteExpense = useCallback((expenseId) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((expense) => expense.id !== expenseId),
    }));
  }, []);

  const addIncome = useCallback((incomeInput) => {
    const nowIso = new Date().toISOString();
    const newIncome = {
      id: generateId('inc'),
      description: incomeInput.description.trim(),
      amount: Math.round(Number(incomeInput.amount) * 100) / 100,
      date: incomeInput.date,
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    };

    setState((prev) => ({
      ...prev,
      incomes: [newIncome, ...(prev.incomes || [])],
    }));
    return newIncome;
  }, []);

  const deleteIncome = useCallback((incomeId) => {
    setState((prev) => ({
      ...prev,
      incomes: (prev.incomes || []).filter((inc) => inc.id !== incomeId),
    }));
  }, []);

  const saveMonthBudget = useCallback((monthKey, budgetConfig) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      budgets: {
        ...prev.budgets,
        [monthKey]: {
          mode: budgetConfig.mode === 'category' ? 'category' : 'overall',
          overallLimit: Number(budgetConfig.overallLimit || 0),
          categoryLimits: { ...(budgetConfig.categoryLimits || {}) },
          updatedAt: nowIso,
        },
      },
    }));
  }, []);

  const saveMerchantPreference = useCallback((merchantKey, categoryId) => {
    const norm = (merchantKey || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm || !categoryId) return;
    setState((prev) => ({
      ...prev,
      merchantPreferences: {
        ...prev.merchantPreferences,
        [norm]: categoryId,
      },
    }));
  }, []);

  const deleteMerchantPreference = useCallback((merchantKey) => {
    setState((prev) => {
      const next = { ...prev.merchantPreferences };
      delete next[merchantKey];
      return { ...prev, merchantPreferences: next };
    });
  }, []);

  const addKeywordRule = useCallback((keyword, categoryId) => {
    const norm = (keyword || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm || !categoryId) return;
    setState((prev) => {
      const filtered = prev.keywordRules.filter(
        (rule) => rule.keyword.toLowerCase() !== norm
      );
      return {
        ...prev,
        keywordRules: [{ keyword: norm, categoryId }, ...filtered],
      };
    });
  }, []);

  const deleteKeywordRule = useCallback((keyword) => {
    setState((prev) => ({
      ...prev,
      keywordRules: prev.keywordRules.filter((rule) => rule.keyword !== keyword),
    }));
  }, []);

  const addCategory = useCallback((name, color = '#0f766e') => {
    const cleanName = (name || '').trim();
    if (!cleanName) return null;

    const baseId = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'custom';

    let created = null;
    setState((prev) => {
      const exists = prev.categories.some(
        (c) => c.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (exists) return prev;

      const uniqueId = prev.categories.some((c) => c.id === baseId)
        ? `${baseId}-${Date.now().toString(36)}`
        : baseId;

      created = { id: uniqueId, name: cleanName, color, icon: 'Tag', isCustom: true };
      return {
        ...prev,
        categories: [...prev.categories, created],
      };
    });
    return created;
  }, []);

  const deleteCategory = useCallback((categoryId) => {
    if (!categoryId || categoryId === 'others') return;
    setState((prev) => {
      const nextCategories = prev.categories.filter((c) => c.id !== categoryId);
      const nextExpenses = prev.expenses.map((exp) =>
        exp.categoryId === categoryId ? { ...exp, categoryId: 'others' } : exp
      );
      const nextRules = prev.keywordRules.map((rule) =>
        rule.categoryId === categoryId ? { ...rule, categoryId: 'others' } : rule
      );
      const nextPrefs = Object.fromEntries(
        Object.entries(prev.merchantPreferences || {}).map(([k, v]) => [
          k,
          v === categoryId ? 'others' : v,
        ])
      );
      const nextBudgets = {};
      for (const [mKey, bgt] of Object.entries(prev.budgets || {})) {
        const nextCatLimits = { ...(bgt.categoryLimits || {}) };
        delete nextCatLimits[categoryId];
        nextBudgets[mKey] = { ...bgt, categoryLimits: nextCatLimits };
      }
      return {
        ...prev,
        categories: nextCategories,
        expenses: nextExpenses,
        keywordRules: nextRules,
        merchantPreferences: nextPrefs,
        budgets: nextBudgets,
      };
    });
  }, []);

  const resetAllData = useCallback(() => {
    setState(createEmptyState());
    setActiveMonth(getMonthKey(getTodayISO()));
  }, []);

  const updateSettings = useCallback((partialSettings) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partialSettings,
      },
    }));
  }, []);

  const clearDemoData = useCallback(() => {
    setState((prev) => {
      const empty = createEmptyState();
      return {
        ...empty,
        settings: { ...prev.settings },
      };
    });
  }, []);

  const restoreDemoData = useCallback(() => {
    setState(createDemoState());
  }, []);

  const replaceState = useCallback((nextState) => {
    setState(nextState);
  }, []);

  const value = {
    state,
    setState,
    activeMonth,
    setActiveMonth,
    storageError,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    deleteIncome,
    saveMonthBudget,
    saveMerchantPreference,
    deleteMerchantPreference,
    addKeywordRule,
    deleteKeywordRule,
    addCategory,
    deleteCategory,
    updateSettings,
    clearDemoData,
    restoreDemoData,
    resetAllData,
    replaceState,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside a FinanceProvider');
  }
  return ctx;
}
