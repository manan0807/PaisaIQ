import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext.jsx';
import { useInstallPrompt } from '../hooks/useInstallPrompt.js';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import {
  exportStateAsJSON,
  parseAndValidateImportJSON,
} from '../services/storageService.js';
import { Card } from '../components/common/Card.jsx';
import { Button } from '../components/common/Button.jsx';
import { Badge } from '../components/common/Badge.jsx';

export function SettingsPage() {
  const {
    state,
    updateSettings,
    addCategory,
    deleteCategory,
    clearDemoData,
    restoreDemoData,
    resetAllData,
    replaceState,
  } = useFinance();

  const isOnline = useOnlineStatus();
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = useInstallPrompt();

  const importInputRef = useRef(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#0f766e');
  const [categoryError, setCategoryError] = useState('');
  const [importStatus, setImportStatus] = useState({ type: '', message: '' });
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    const json = exportStateAsJSON(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paisaiq-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validatedState = parseAndValidateImportJSON(text);
      replaceState(validatedState);
      setImportStatus({
        type: 'success',
        message: `Imported ${validatedState.expenses.length} expense(s) successfully.`,
      });
    } catch (error) {
      setImportStatus({
        type: 'error',
        message: error.message || 'Unable to import JSON backup.',
      });
    } finally {
      event.target.value = '';
    }
  };

  const handleAddCategory = (event) => {
    event.preventDefault();
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setCategoryError('Category name must be at least 2 characters.');
      return;
    }
    const duplicate = state.categories.some(
      (cat) => cat.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setCategoryError('A category with this name already exists.');
      return;
    }

    addCategory(trimmed, newCategoryColor);
    setNewCategoryName('');
    setCategoryError('');
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Currency, income tracking, custom categories, JSON backup, and PWA install options
          </p>
        </div>
      </header>

      <div className="grid-2">
        {/* General Preferences */}
        <Card title="General &amp; Display" subtitle="Customize currency, theme, and month preferences">
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label htmlFor="currency-select" className="form-label">
                  Currency
                </label>
                <select
                  id="currency-select"
                  className="form-select"
                  value={state.settings?.currency || 'INR'}
                  onChange={(e) => updateSettings({ currency: e.target.value })}
                >
                  <option value="INR">INR (₹) — Indian Rupee</option>
                  <option value="USD">USD ($) — US Dollar</option>
                  <option value="EUR">EUR (€) — Euro</option>
                  <option value="GBP">GBP (£) — British Pound</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="theme-select" className="form-label">
                  Color Theme
                </label>
                <select
                  id="theme-select"
                  className="form-select"
                  value={state.settings?.theme || 'system'}
                  onChange={(e) => updateSettings({ theme: e.target.value })}
                >
                  <option value="system">Match System</option>
                  <option value="light">Light Mode</option>
                  <option value="dark">Dark Mode</option>
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label htmlFor="month-start-day" className="form-label">
                  Preferred Budget Cycle Day
                </label>
                <select
                  id="month-start-day"
                  className="form-select"
                  value={state.settings?.monthStartDay || 1}
                  onChange={(e) => updateSettings({ monthStartDay: Number(e.target.value) })}
                >
                  {[1, 5, 10, 15, 20, 25].map((day) => (
                    <option key={day} value={day}>
                      Day {day} of month
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="default-income" className="form-label">
                  Baseline Monthly Income ({state.settings?.currency || 'INR'})
                </label>
                <input
                  id="default-income"
                  type="number"
                  min="0"
                  step="500"
                  className="form-input tabular-nums"
                  value={state.settings?.monthlyIncome ?? 0}
                  onChange={(e) =>
                    updateSettings({
                      monthlyIncome: Math.max(0, Number(e.target.value || 0)),
                    })
                  }
                />
              </div>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
                fontSize: '0.9rem',
                paddingTop: 4,
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(state.settings?.trackIncome)}
                onChange={(e) => updateSettings({ trackIncome: e.target.checked })}
              />
              <span>Enable income tracking on Dashboard &amp; Transactions</span>
            </label>
          </div>
        </Card>

        {/* Mobile PWA & Sync Status */}
        <Card
          title="Mobile App &amp; Offline PWA"
          subtitle="Install PaisaIQ on Android, iOS, or desktop for offline access"
        >
          <div style={{ display: 'grid', gap: 12, fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Badge tone={isOnline ? 'success' : 'warning'}>
                {isOnline ? 'Online' : 'Offline Mode Active'}
              </Badge>
              <Badge tone="info">LocalStorage Schema v{state.schemaVersion}</Badge>
              <Badge>{state.expenses.length} Expenses Stored</Badge>
            </div>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
              Expenses, budgets, and insights work completely offline and are saved locally on your
              device. Data records include timestamps and sync markers ready for future cloud sync.
            </p>

            {isInstalled ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-success)', fontWeight: 600 }}>
                <CheckCircle2 size={18} />
                <span>PaisaIQ is running as an installed app.</span>
              </div>
            ) : canPromptInstall ? (
              <div>
                <Button variant="primary" onClick={promptInstall}>
                  <Smartphone size={16} />
                  Install PaisaIQ App
                </Button>
              </div>
            ) : isIOS ? (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-subtle)',
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <strong>iOS Install Tip:</strong> Tap the Safari <strong>Share</strong> icon and
                choose <strong>Add to Home Screen</strong> to install PaisaIQ.
              </div>
            ) : (
              <p className="form-hint">
                Open this app in Chrome, Edge, or Android/iOS Safari (served via production build or
                HTTPS) to install it to your home screen.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Category Management */}
      <Card
        title="Categories"
        subtitle="Manage your spending buckets (deleting a custom category reassigns its expenses to Others)"
      >
        <form
          onSubmit={handleAddCategory}
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 16 }}
        >
          <input
            type="text"
            aria-label="New category name"
            className="form-input"
            style={{ flex: '1 1 200px', maxWidth: 320 }}
            placeholder="Add custom category (e.g., Health, Hostel)"
            value={newCategoryName}
            onChange={(e) => {
              setNewCategoryName(e.target.value);
              setCategoryError('');
            }}
          />
          <input
            type="color"
            aria-label="New category color"
            value={newCategoryColor}
            onChange={(e) => setNewCategoryColor(e.target.value)}
            style={{
              width: 44,
              height: 44,
              padding: 4,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              cursor: 'pointer',
            }}
          />
          <Button type="submit" variant="primary">
            <Plus size={16} /> Add Category
          </Button>
        </form>
        {categoryError && (
          <p className="form-error" style={{ marginBottom: 12 }}>
            {categoryError}
          </p>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: 10,
          }}
        >
          {state.categories.map((cat) => (
            <div
              key={cat.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-app)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: '9999px',
                    backgroundColor: cat.color,
                  }}
                />
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{cat.name}</span>
              </div>

              {cat.isCustom ? (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  aria-label={`Delete custom category ${cat.name}`}
                  onClick={() => deleteCategory(cat.id)}
                >
                  <Trash2 size={14} />
                </button>
              ) : (
                <Badge>Default</Badge>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Data Export, Import & Reset */}
      <Card
        title="Data Export, Import &amp; Reset"
        subtitle="Move or back up your financial records using validated JSON files"
      >
        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFile}
          style={{ display: 'none' }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Button variant="primary" onClick={handleExport}>
            <Download size={16} />
            Export JSON Backup
          </Button>

          <Button variant="secondary" onClick={() => importInputRef.current?.click()}>
            <Upload size={16} />
            Import JSON Backup
          </Button>

          {state.isDemoData ? (
            <Button variant="secondary" onClick={clearDemoData}>
              <Trash2 size={16} />
              Clear Demo Data
            </Button>
          ) : (
            <Button variant="secondary" onClick={restoreDemoData}>
              <RotateCcw size={16} />
              Load Sample Demo Data
            </Button>
          )}

          {confirmReset ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Button
                variant="danger"
                onClick={() => {
                  resetAllData();
                  setConfirmReset(false);
                }}
              >
                Confirm Wipe All Data
              </Button>
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmReset(true)}>
              <Trash2 size={16} />
              Reset All Data
            </Button>
          )}
        </div>

        {importStatus.message && (
          <div
            role={importStatus.type === 'error' ? 'alert' : 'status'}
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor:
                importStatus.type === 'error'
                  ? 'var(--status-danger-soft)'
                  : 'var(--status-success-soft)',
              color:
                importStatus.type === 'error'
                  ? 'var(--status-danger)'
                  : 'var(--status-success)',
              fontSize: '0.88rem',
              fontWeight: 600,
            }}
          >
            {importStatus.message}
          </div>
        )}
      </Card>
    </div>
  );
}
