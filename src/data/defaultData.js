import { getMonthKey, getTodayISO } from '../utils/formatters.js';

export const SCHEMA_VERSION = 1;

export const DEFAULT_CATEGORIES = [
  { id: 'food', name: 'Food', color: '#0f766e', icon: 'Utensils' },
  { id: 'travel', name: 'Travel', color: '#0369a1', icon: 'Train' },
  { id: 'shopping', name: 'Shopping', color: '#7c3aed', icon: 'ShoppingBag' },
  { id: 'entertainment', name: 'Entertainment', color: '#db2777', icon: 'Film' },
  { id: 'bills', name: 'Bills', color: '#d97706', icon: 'Receipt' },
  { id: 'education', name: 'Education', color: '#2563eb', icon: 'GraduationCap' },
  { id: 'others', name: 'Others', color: '#64748b', icon: 'Layers' },
];

export const DEFAULT_KEYWORD_RULES = [
  { keyword: "domino's", categoryId: 'food' },
  { keyword: 'dominos', categoryId: 'food' },
  { keyword: 'swiggy', categoryId: 'food' },
  { keyword: 'zomato', categoryId: 'food' },
  { keyword: 'cafe', categoryId: 'food' },
  { keyword: 'canteen', categoryId: 'food' },
  { keyword: 'restaurant', categoryId: 'food' },
  { keyword: 'chai', categoryId: 'food' },
  { keyword: 'grocery', categoryId: 'food' },
  { keyword: 'blinkit', categoryId: 'food' },
  { keyword: 'zepto', categoryId: 'food' },

  { keyword: 'metro', categoryId: 'travel' },
  { keyword: 'uber', categoryId: 'travel' },
  { keyword: 'ola', categoryId: 'travel' },
  { keyword: 'rapido', categoryId: 'travel' },
  { keyword: 'irctc', categoryId: 'travel' },
  { keyword: 'petrol', categoryId: 'travel' },
  { keyword: 'bus', categoryId: 'travel' },
  { keyword: 'flight', categoryId: 'travel' },

  { keyword: 'amazon', categoryId: 'shopping' },
  { keyword: 'flipkart', categoryId: 'shopping' },
  { keyword: 'myntra', categoryId: 'shopping' },
  { keyword: 'ajio', categoryId: 'shopping' },
  { keyword: 'dmart', categoryId: 'shopping' },
  { keyword: 'decathlon', categoryId: 'shopping' },

  { keyword: 'netflix', categoryId: 'entertainment' },
  { keyword: 'spotify', categoryId: 'entertainment' },
  { keyword: 'bookmyshow', categoryId: 'entertainment' },
  { keyword: 'pvr', categoryId: 'entertainment' },
  { keyword: 'inox', categoryId: 'entertainment' },
  { keyword: 'youtube', categoryId: 'entertainment' },
  { keyword: 'hotstar', categoryId: 'entertainment' },

  { keyword: 'electricity', categoryId: 'bills' },
  { keyword: 'jio', categoryId: 'bills' },
  { keyword: 'airtel', categoryId: 'bills' },
  { keyword: 'broadband', categoryId: 'bills' },
  { keyword: 'wifi', categoryId: 'bills' },
  { keyword: 'rent', categoryId: 'bills' },
  { keyword: 'recharge', categoryId: 'bills' },
  { keyword: 'gas', categoryId: 'bills' },

  { keyword: 'udemy', categoryId: 'education' },
  { keyword: 'coursera', categoryId: 'education' },
  { keyword: 'book', categoryId: 'education' },
  { keyword: 'tuition', categoryId: 'education' },
  { keyword: 'exam', categoryId: 'education' },
  { keyword: 'stationery', categoryId: 'education' },
  { keyword: 'college', categoryId: 'education' },
];

export const DEFAULT_SETTINGS = {
  currency: 'INR',
  monthStartDay: 1,
  trackIncome: true,
  monthlyIncome: 25000,
  theme: 'system', // 'light' | 'dark' | 'system'
};

/**
 * Creates a clean empty state (used when starting fresh or clearing demo data).
 */
export function createEmptyState(now = new Date()) {
  const currentMonth = getMonthKey(getTodayISO(now));
  return {
    schemaVersion: SCHEMA_VERSION,
    isDemoData: false,
    updatedAt: now.toISOString(),
    syncStatus: 'local',
    categories: DEFAULT_CATEGORIES.map((cat) => ({ ...cat })),
    keywordRules: DEFAULT_KEYWORD_RULES.map((rule) => ({ ...rule })),
    merchantPreferences: {},
    expenses: [],
    incomes: [],
    budgets: {
      [currentMonth]: {
        mode: 'overall', // 'overall' | 'category'
        overallLimit: 0,
        categoryLimits: {},
        updatedAt: now.toISOString(),
      },
    },
    receiptScans: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/**
 * Helper to build YYYY-MM-DD dates in an offset month relative to `now`.
 */
function buildRelativeDate(now, monthOffset, dayOfMonth) {
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, dayOfMonth), maxDay);
  target.setDate(safeDay);
  return getTodayISO(target);
}

/**
 * Creates a realistic Indian student / young-professional demo dataset
 * for the current and previous month so every feature can be explored right away.
 */
export function createDemoState(now = new Date()) {
  const currentMonth = getMonthKey(getTodayISO(now));
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonth = getMonthKey(getTodayISO(prevMonthDate));
  const todayDay = now.getDate();

  const sampleExpenses = [
    {
      id: 'txn_demo_01',
      description: "Domino's Pizza Dinner",
      merchant: "Domino's",
      amount: 549,
      categoryId: 'food',
      date: buildRelativeDate(now, 0, Math.max(1, todayDay - 1)),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_02',
      description: 'Delhi Metro Smart Card Top-up',
      merchant: 'Metro',
      amount: 400,
      categoryId: 'travel',
      date: buildRelativeDate(now, 0, Math.max(1, todayDay - 2)),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_03',
      description: 'Airtel Fiber Broadband Bill',
      merchant: 'Airtel',
      amount: 799,
      categoryId: 'bills',
      date: buildRelativeDate(now, 0, 2),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_04',
      description: 'Amazon Mechanical Keyboard Wrist Rest',
      merchant: 'Amazon',
      amount: 1299,
      categoryId: 'shopping',
      date: buildRelativeDate(now, 0, Math.max(1, todayDay - 3)),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_05',
      description: 'Netflix Monthly Plan',
      merchant: 'Netflix',
      amount: 199,
      categoryId: 'entertainment',
      date: buildRelativeDate(now, 0, 1),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_06',
      description: 'Udemy React Architecture Course',
      merchant: 'Udemy',
      amount: 499,
      categoryId: 'education',
      date: buildRelativeDate(now, 0, Math.max(1, todayDay - 4)),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_07',
      description: 'Swiggy Lunch Bowl & Cold Coffee',
      merchant: 'Swiggy',
      amount: 320,
      categoryId: 'food',
      date: buildRelativeDate(now, 0, todayDay),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    // Previous month transactions for period-over-period comparisons
    {
      id: 'txn_demo_prev_01',
      description: 'Zomato Weekend Biryani',
      merchant: 'Zomato',
      amount: 680,
      categoryId: 'food',
      date: buildRelativeDate(now, -1, 18),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_prev_02',
      description: 'Uber Airport Cab',
      merchant: 'Uber',
      amount: 620,
      categoryId: 'travel',
      date: buildRelativeDate(now, -1, 14),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_prev_03',
      description: 'Airtel Fiber Broadband Bill',
      merchant: 'Airtel',
      amount: 799,
      categoryId: 'bills',
      date: buildRelativeDate(now, -1, 3),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
    {
      id: 'txn_demo_prev_04',
      description: 'College Exam Form & Printouts',
      merchant: 'College',
      amount: 950,
      categoryId: 'education',
      date: buildRelativeDate(now, -1, 9),
      source: 'manual',
      confidence: 'high',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      syncStatus: 'local',
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    isDemoData: true,
    updatedAt: now.toISOString(),
    syncStatus: 'local',
    categories: DEFAULT_CATEGORIES.map((cat) => ({ ...cat })),
    keywordRules: DEFAULT_KEYWORD_RULES.map((rule) => ({ ...rule })),
    merchantPreferences: {
      "domino's": 'food',
      metro: 'travel',
      netflix: 'entertainment',
      amazon: 'shopping',
    },
    expenses: sampleExpenses,
    incomes: [
      {
        id: 'inc_demo_01',
        description: 'Monthly Allowance & Freelance',
        amount: 15000,
        date: buildRelativeDate(now, 0, 1),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        syncStatus: 'local',
      },
    ],
    budgets: {
      [currentMonth]: {
        mode: 'category',
        overallLimit: 12000,
        categoryLimits: {
          food: 3500,
          travel: 1500,
          shopping: 2500,
          entertainment: 1000,
          bills: 1800,
          education: 1200,
          others: 500,
        },
        updatedAt: now.toISOString(),
      },
      [previousMonth]: {
        mode: 'overall',
        overallLimit: 10000,
        categoryLimits: {},
        updatedAt: now.toISOString(),
      },
    },
    receiptScans: [],
    settings: {
      ...DEFAULT_SETTINGS,
      monthlyIncome: 15000,
    },
  };
}
