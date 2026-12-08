# PaisaIQ — Personal Financial Intelligence System

**PaisaIQ** is a mobile-first, installable Progressive Web App (PWA) for personal expense tracking, monthly budget management, rule-based financial insights, hypothetical planning, and browser-based receipt OCR — built with **React**, **Vite**, **Recharts**, and **Tesseract.js**, with **INR (`₹`)** and Indian numbering (`en-IN`) support by default.

---

## Core Features

1. **Interactive Financial Dashboard**
   - Dynamic KPIs for Monthly Spending, Remaining Budget, Budget Utilization %, and optional Recorded Income.
   - Interactive Recharts Donut Chart for category-wise spending breakdown.
   - Recent transactions feed, live financial observations, month switcher, and Quick Add Expense modal.
   - Clearly labeled sample demo dataset on first launch with one-click **Clear Demo Data**.

2. **Monthly & Category-Wise Budget Management**
   - Choose per month (`YYYY-MM`) between **Overall Monthly Budget** or **Category-Wise Budgets**.
   - Prevents double-counting: in Category-Wise mode, total budget strictly equals the sum of category limits.
   - Non-destructive monthly history archive plus one-click **Copy from Previous Month**.

3. **Automatic Expense Categorization & Learning**
   - Priority pipeline: Learned Merchant Preferences → Configurable Keyword Rules → Category Name Match → Low-Confidence Confirmation Prompt.
   - User overrides and confirmations are saved as learned merchant preferences for future expenses.
   - Manage custom keyword rules and learned merchants anytime via **Transactions → Auto-Rules**.

4. **Transparent Rule-Based Spending Insights**
   - Average daily spending, 7-day rolling weekly comparisons, period-over-period monthly comparisons, budget warnings (≥80% and >100%), and median-based outlier detection.
   - Every observation displays its exact calculation formula and only renders when sufficient records exist.

5. **What-If Financial Simulator**
   - Sandbox simulator isolated in local component state so hypothetical experiments never alter real transactions or budgets.
   - Quick presets (*Reduce Food by ₹500*, *Save ₹2,000/month*, *Cut Total Spend by 15%*, *Afford ₹10,000 Purchase?*) plus a multi-month Recharts cumulative savings projection chart.

6. **Smart Receipt Scanner (Tesseract.js OCR)**
   - Upload receipt images, capture photos via mobile camera (`capture="environment"`), or run the built-in **Sample Receipt OCR Demo**.
   - Extracts merchant, total amount, transaction date, line items, and suggested category.
   - Badges clearly distinguish **OCR Extracted** values from **User Confirmed** edits, with duplicate transaction detection before saving.

7. **Settings, Backup & Mobile PWA**
   - Multi-currency support (`INR ₹`, `USD $`, `EUR €`, `GBP £`), Light/Dark/System theme, custom categories, and validated JSON Export/Import.
   - Workbox service worker precaching (`vite-plugin-pwa`) for offline expense entry and budget viewing.

---

## Tech Stack

| Layer | Choice | Purpose |
| :--- | :--- | :--- |
| UI Framework | React 18 + Vite 6 | Fast component rendering and optimized production bundling |
| Routing | React Router 6 | Client-side navigation across all 7 application pages |
| Visualization | Recharts | Responsive Donut, Bar, and Area charts |
| Icons | Lucide React | Consistent, accessible vector icons |
| Receipt OCR | Tesseract.js (lazy-loaded) | Client-side receipt text extraction in the browser |
| Persistence | LocalStorage + `storageService.js` | Schema-versioned offline storage (`v1`) with migration & JSON backup |
| PWA | `vite-plugin-pwa` (Workbox) | Web App Manifest, icons, and offline precaching |
| Testing | Vitest | Automated unit tests for calculations, categorization, insights, simulator, storage & OCR parsing |

---

## Folder Structure

```text
├── public/
│   ├── _redirects                 # Netlify SPA fallback routing
│   └── icons/                     # SVG & PNG PWA app icons (192x192, 512x512, apple-touch-icon)
├── src/
│   ├── components/
│   │   ├── common/                # Reusable Button, Card, Badge, Modal, ProgressBar, EmptyState
│   │   ├── dashboard/             # CategorySpendingChart (Recharts)
│   │   └── transactions/          # ExpenseFormModal, IncomeFormModal, CategorizationRulesModal
│   ├── context/
│   │   └── FinanceContext.jsx     # Single source of truth state provider
│   ├── data/
│   │   └── defaultData.js         # Schema v1 defaults, categories, keyword rules & demo dataset
│   ├── hooks/
│   │   ├── useInstallPrompt.js    # PWA install prompt & iOS standalone detection
│   │   ├── useOnlineStatus.js     # Online/offline connectivity listener
│   │   └── useTheme.js            # Light/dark/system CSS theme synchronization
│   ├── layouts/
│   │   └── AppShell.jsx           # Desktop sidebar, mobile header/drawer & bottom tab bar
│   ├── pages/
│   │   ├── DashboardPage.jsx
│   │   ├── TransactionsPage.jsx
│   │   ├── BudgetsPage.jsx
│   │   ├── InsightsPage.jsx
│   │   ├── ScannerPage.jsx
│   │   ├── SimulatorPage.jsx
│   │   └── SettingsPage.jsx
│   ├── services/
│   │   ├── budgetService.js
│   │   ├── categorizationService.js
│   │   ├── financeCalculations.js
│   │   ├── insightsService.js
│   │   ├── ocrService.js
│   │   ├── receiptParserService.js
│   │   ├── simulatorService.js
│   │   └── storageService.js
│   ├── styles/
│   │   ├── global.css
│   │   └── tokens.css
│   ├── utils/
│   │   └── formatters.js          # INR (en-IN) currency formatting & local ISO dates
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
├── vercel.json                    # Vercel SPA rewrite configuration
└── vite.config.js                 # Vite, PWA Workbox & Rollup chunking config
```

---

## Local Setup & Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (typically `http://localhost:5173`).

3. **Run automated unit tests:**
   ```bash
   npm test
   ```

4. **Build for production & test PWA locally:**
   ```bash
   npm run build
   npm run preview
   ```

---

## Installing as a Mobile App (PWA)

- **Android (Chrome / Edge):** Open the deployed HTTPS URL (or `vite preview` over HTTPS/localhost), tap the browser menu or **Settings → Install PaisaIQ App**, and choose **Install**.
- **iOS (Safari):** Open the app in Safari, tap the **Share** icon, and choose **Add to Home Screen**.

### Future Cloud Sync & Native Distribution
- **Cloud Sync:** Every record in `storageService.js` includes `updatedAt` timestamps and `syncStatus` fields (`'local' | 'synced'`), allowing a backend (e.g., Supabase, Firebase, or REST API) to synchronize offline-entered records without rewriting UI pages.
- **Native App Stores:** Because PaisaIQ uses standard responsive React + Vite output in `dist/`, it can be wrapped with **Capacitor** (`npx cap init` / `npx cap add android` / `npx cap add ios`) when native store packaging is needed.

---

## Deployment

PaisaIQ is a static SPA + PWA and deploys cleanly to **Vercel** or **Netlify**:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- SPA route fallbacks are preconfigured via [vercel.json](file:///c:/Users/91888/Downloads/expense-manager/vercel.json) and [public/_redirects](file:///c:/Users/91888/Downloads/expense-manager/public/_redirects).

---

## Portfolio Screenshots Checklist

Before pushing to GitHub, you can capture screenshots in a `docs/screenshots/` folder covering:
1. Dashboard (Desktop Light & Dark mode)
2. Mobile Bottom Navigation & Quick Add Expense Modal
3. Category-Wise Budgets & Progress Bars
4. Smart Insights & What-If Simulator Charts
5. Receipt Scanner OCR Review & Duplicate Detection
