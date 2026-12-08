import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext.jsx';
import {
  filterExpenses,
  getAvailableMonths,
  sortExpenses,
} from '../services/financeCalculations.js';
import {
  formatCurrency,
  formatDate,
  formatMonthLabel,
  getMonthKey,
  getTodayISO,
} from '../utils/formatters.js';
import { Card } from '../components/common/Card.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ExpenseFormModal } from '../components/transactions/ExpenseFormModal.jsx';
import { IncomeFormModal } from '../components/transactions/IncomeFormModal.jsx';
import { CategorizationRulesModal } from '../components/transactions/CategorizationRulesModal.jsx';

export function TransactionsPage() {
  const { state, deleteExpense, deleteIncome } = useFinance();
  const currency = state.settings?.currency || 'INR';
  const trackIncome = Boolean(state.settings?.trackIncome);

  const [activeTab, setActiveTab] = useState('expenses'); // 'expenses' | 'income'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [sortBy, setSortBy] = useState('date-desc');

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const currentMonthKey = getMonthKey(getTodayISO());
  const availableMonths = useMemo(
    () => getAvailableMonths(state, currentMonthKey),
    [state, currentMonthKey]
  );

  const categoryById = useMemo(
    () => Object.fromEntries(state.categories.map((cat) => [cat.id, cat])),
    [state.categories]
  );

  const filteredExpenses = useMemo(() => {
    const filtered = filterExpenses(state.expenses, {
      monthKey: selectedMonth,
      categoryId: selectedCategory,
      searchQuery,
    });
    return sortExpenses(filtered, sortBy);
  }, [state.expenses, selectedMonth, selectedCategory, searchQuery, sortBy]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, item) => sum + item.amount, 0),
    [filteredExpenses]
  );

  const sortedIncomes = useMemo(() => {
    const list = (state.incomes || []).filter((inc) =>
      selectedMonth === 'all' ? true : getMonthKey(inc.date) === selectedMonth
    );
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [state.incomes, selectedMonth]);

  const openAddExpense = () => {
    setEditingExpense(null);
    setIsExpenseModalOpen(true);
  };

  const openEditExpense = (expense) => {
    setEditingExpense(expense);
    setIsExpenseModalOpen(true);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedMonth('all');
    setSortBy('date-desc');
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">
            Search, filter, add, edit, and manage your spending records
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Button variant="secondary" onClick={() => setIsRulesModalOpen(true)}>
            <Sparkles size={16} />
            Auto-Rules
          </Button>
          {trackIncome && (
            <Button variant="secondary" onClick={() => setIsIncomeModalOpen(true)}>
              <Plus size={16} />
              Add Income
            </Button>
          )}
          <Button variant="primary" onClick={openAddExpense}>
            <Plus size={16} />
            Add Expense
          </Button>
        </div>
      </header>

      {trackIncome && (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant={activeTab === 'expenses' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab('expenses')}
          >
            Expenses ({state.expenses.length})
          </Button>
          <Button
            variant={activeTab === 'income' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab('income')}
          >
            Income ({(state.incomes || []).length})
          </Button>
        </div>
      )}

      {activeTab === 'expenses' ? (
        <>
          <Card>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: 12,
              }}
            >
              <div className="form-group">
                <label htmlFor="txn-search" className="form-label">
                  Search
                </label>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={16}
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    id="txn-search"
                    type="search"
                    className="form-input"
                    style={{ paddingLeft: 36 }}
                    placeholder="Description or merchant..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="txn-month" className="form-label">
                  Month
                </label>
                <select
                  id="txn-month"
                  className="form-select"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                >
                  <option value="all">All Months</option>
                  {availableMonths.map((monthKey) => (
                    <option key={monthKey} value={monthKey}>
                      {formatMonthLabel(monthKey)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="txn-category" className="form-label">
                  Category
                </label>
                <select
                  id="txn-category"
                  className="form-select"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  {state.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="txn-sort" className="form-label">
                  Sort By
                </label>
                <select
                  id="txn-sort"
                  className="form-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="date-desc">Newest First</option>
                  <option value="date-asc">Oldest First</option>
                  <option value="amount-desc">Highest Amount</option>
                  <option value="amount-asc">Lowest Amount</option>
                </select>
              </div>
            </div>
          </Card>

          <Card
            title="Expense Ledger"
            subtitle={`Showing ${filteredExpenses.length} transaction(s) · Total: ${formatCurrency(
              filteredTotal,
              currency
            )}`}
            action={
              (searchQuery || selectedCategory !== 'all' || selectedMonth !== 'all') && (
                <Button variant="ghost" size="sm" onClick={resetFilters}>
                  Reset Filters
                </Button>
              )
            }
          >
            {filteredExpenses.length === 0 ? (
              <EmptyState
                icon={ArrowLeftRight}
                title={
                  state.expenses.length === 0
                    ? 'No expenses recorded yet'
                    : 'No expenses match these filters'
                }
                description={
                  state.expenses.length === 0
                    ? 'Start tracking by adding your first expense.'
                    : 'Try clearing your search query or switching to All Months.'
                }
                action={
                  state.expenses.length === 0 ? (
                    <Button variant="primary" onClick={openAddExpense}>
                      <Plus size={16} /> Add First Expense
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={resetFilters}>
                      Clear Filters
                    </Button>
                  )
                }
              />
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {filteredExpenses.map((expense) => {
                  const category = categoryById[expense.categoryId];
                  const isConfirming = confirmDeleteId === expense.id;

                  return (
                    <div
                      key={expense.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-app)',
                      }}
                    >
                      <div style={{ minWidth: 200, flex: 1 }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {expense.description}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 4,
                            fontSize: '0.8rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <span>{formatDate(expense.date)}</span>
                          <span>·</span>
                          <Badge>{category?.name || 'Others'}</Badge>
                          {expense.merchant && (
                            <>
                              <span>·</span>
                              <span>{expense.merchant}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          className="tabular-nums"
                          style={{ fontWeight: 700, fontSize: '1rem', whiteSpace: 'nowrap' }}
                        >
                          {formatCurrency(expense.amount, currency)}
                        </div>

                        {isConfirming ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                deleteExpense(expense.id);
                                setConfirmDeleteId(null);
                              }}
                            >
                              Delete
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Edit ${expense.description}`}
                              onClick={() => openEditExpense(expense)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Delete ${expense.description}`}
                              onClick={() => setConfirmDeleteId(expense.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      ) : (
        <Card
          title="Recorded Income"
          subtitle={`Showing ${sortedIncomes.length} income entry(s)`}
        >
          {sortedIncomes.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No income entries yet"
              description="Record allowance, stipend, salary, or freelance income to compare against monthly spending."
              action={
                <Button variant="primary" onClick={() => setIsIncomeModalOpen(true)}>
                  <Plus size={16} /> Add Income
                </Button>
              }
            />
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {sortedIncomes.map((inc) => (
                <div
                  key={inc.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-app)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{inc.description}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 3 }}>
                      {formatDate(inc.date)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      className="tabular-nums"
                      style={{ fontWeight: 700, color: 'var(--status-success)' }}
                    >
                      +{formatCurrency(inc.amount, currency)}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${inc.description}`}
                      onClick={() => deleteIncome(inc.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <ExpenseFormModal
        isOpen={isExpenseModalOpen}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        initialExpense={editingExpense}
      />

      <IncomeFormModal
        isOpen={isIncomeModalOpen}
        onClose={() => setIsIncomeModalOpen(false)}
      />

      <CategorizationRulesModal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
      />
    </div>
  );
}
