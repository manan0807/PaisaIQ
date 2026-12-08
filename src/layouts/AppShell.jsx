import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  Sparkles,
  ScanLine,
  SlidersHorizontal,
  Settings,
  Sun,
  Moon,
  Wifi,
  WifiOff,
  Menu,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext.jsx';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import { useTheme } from '../hooks/useTheme.js';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import './AppShell.css';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', shortLabel: 'Expenses', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', shortLabel: 'Budgets', icon: Wallet },
  { to: '/insights', label: 'Insights', shortLabel: 'Insights', icon: Sparkles },
  { to: '/scanner', label: 'Receipt Scanner', shortLabel: 'Scan', icon: ScanLine },
  { to: '/simulator', label: 'What-If Simulator', shortLabel: 'Simulator', icon: SlidersHorizontal },
  { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_PATHS = ['/', '/transactions', '/scanner', '/budgets', '/insights'];

export function AppShell() {
  const { state, updateSettings, clearDemoData, storageError } = useFinance();
  const isOnline = useOnlineStatus();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const theme = state.settings?.theme || 'system';
  useTheme(theme);

  const cycleTheme = () => {
    const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
    updateSettings({ theme: next });
  };

  const isDarkTheme =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const mobileBottomItems = NAV_ITEMS.filter((item) => MOBILE_BOTTOM_PATHS.includes(item.to));

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary Navigation">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            ₹
          </div>
          <div>
            <div className="brand-name">PaisaIQ</div>
            <div className="brand-tag">Financial Intelligence</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="status-row">
            <Badge tone={isOnline ? 'success' : 'warning'}>
              {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {isOnline ? 'Online · Local Ready' : 'Offline · Saved Locally'}
            </Badge>
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              title={`Theme: ${theme} (click to switch)`}
              aria-label={`Switch theme, current theme is ${theme}`}
            >
              {isDarkTheme ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="main-wrapper">
        {/* Mobile Header */}
        <header className="mobile-header">
          <div className="mobile-header-left">
            <div className="brand-mark" aria-hidden="true">
              ₹
            </div>
            <div>
              <div className="brand-name">PaisaIQ</div>
            </div>
          </div>

          <div className="mobile-header-actions">
            {!isOnline && (
              <Badge tone="warning">
                <WifiOff size={12} />
                Offline
              </Badge>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              aria-label={`Switch theme, current theme is ${theme}`}
            >
              {isDarkTheme ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="mobile-drawer"
            role="dialog"
            aria-label="Mobile Navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
              <div className="status-row">
                <strong>All Sections</strong>
                <Badge tone={isOnline ? 'success' : 'warning'}>
                  {isOnline ? 'Online' : 'Offline Mode'}
                </Badge>
              </div>
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}

        {/* Active Page Content */}
        <main id="main-content" className="main-content">
          {storageError && (
            <div className="top-banner top-banner-warning" role="alert">
              <span>{storageError}</span>
            </div>
          )}

          {state.isDemoData && (
            <div className="top-banner">
              <span>
                You are viewing <strong>sample demo data</strong> so you can explore PaisaIQ
                immediately.
              </span>
              <Button variant="secondary" size="sm" onClick={clearDemoData}>
                Clear Demo Data
              </Button>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Quick Navigation">
        {mobileBottomItems.map(({ to, shortLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
