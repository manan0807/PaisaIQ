import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Sparkles } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext.jsx';
import {
  deriveMerchantKeyForLearning,
  suggestCategory,
} from '../../services/categorizationService.js';
import { validateExpenseInput } from '../../services/financeCalculations.js';
import { getTodayISO } from '../../utils/formatters.js';
import { Modal } from '../common/Modal.jsx';
import { Button } from '../common/Button.jsx';
import { Badge } from '../common/Badge.jsx';

export function ExpenseFormModal({ isOpen, onClose, initialExpense = null }) {
  const { state, addExpense, updateExpense, saveMerchantPreference } = useFinance();
  const isEditing = Boolean(initialExpense);

  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('others');
  const [date, setDate] = useState(getTodayISO());
  const [hasManualCategory, setHasManualCategory] = useState(false);
  const [lowConfidenceConfirmed, setLowConfidenceConfirmed] = useState(false);
  const [rememberMerchant, setRememberMerchant] = useState(true);
  const [errors, setErrors] = useState({});

  const categoryById = useMemo(
    () => Object.fromEntries(state.categories.map((cat) => [cat.id, cat])),
    [state.categories]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (initialExpense) {
      setDescription(initialExpense.description || '');
      setMerchant(initialExpense.merchant || '');
      setAmount(String(initialExpense.amount || ''));
      setCategoryId(initialExpense.categoryId || state.categories[0]?.id || 'others');
      setDate(initialExpense.date || getTodayISO());
      setHasManualCategory(true);
      setLowConfidenceConfirmed(true);
      setRememberMerchant(false);
    } else {
      setDescription('');
      setMerchant('');
      setAmount('');
      setCategoryId('others');
      setDate(getTodayISO());
      setHasManualCategory(false);
      setLowConfidenceConfirmed(false);
      setRememberMerchant(true);
    }
    setErrors({});
  }, [isOpen, initialExpense, state.categories]);

  const suggestion = useMemo(
    () =>
      suggestCategory({
        description,
        merchant,
        keywordRules: state.keywordRules,
        merchantPreferences: state.merchantPreferences,
        categories: state.categories,
      }),
    [description, merchant, state.keywordRules, state.merchantPreferences, state.categories]
  );

  // Automatically apply suggested category while user types, unless they manually picked one
  useEffect(() => {
    if (!isOpen || isEditing || hasManualCategory) return;
    setCategoryId(suggestion.categoryId);
    if (!suggestion.needsConfirmation) {
      setLowConfidenceConfirmed(true);
    } else {
      setLowConfidenceConfirmed(false);
    }
  }, [isOpen, isEditing, hasManualCategory, suggestion]);

  const learningKey = useMemo(
    () => deriveMerchantKeyForLearning(description, merchant),
    [description, merchant]
  );

  const isOverride =
    !isEditing &&
    description.trim().length > 0 &&
    hasManualCategory &&
    categoryId !== suggestion.categoryId;

  const needsLowConfidenceConfirmation =
    !isEditing &&
    description.trim().length > 0 &&
    suggestion.needsConfirmation &&
    !hasManualCategory &&
    !lowConfidenceConfirmed;

  const handleCategoryChange = (nextCategoryId) => {
    setCategoryId(nextCategoryId);
    setHasManualCategory(true);
    setLowConfidenceConfirmed(true);
    setErrors((prev) => {
      if (!prev.confirmation) return prev;
      const copy = { ...prev };
      delete copy.confirmation;
      return copy;
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const validation = validateExpenseInput({
      description,
      merchant,
      amount,
      date,
      categoryId,
    });

    const nextErrors = { ...validation.errors };
    if (needsLowConfidenceConfirmation) {
      nextErrors.confirmation =
        'Confidence is low for this description. Please confirm or select a category.';
    }

    if (!validation.isValid || Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const finalConfidence = hasManualCategory ? 'high' : suggestion.confidence;

    if (isEditing) {
      updateExpense(initialExpense.id, {
        ...validation.normalized,
        confidence: finalConfidence,
      });
    } else {
      addExpense({
        ...validation.normalized,
        confidence: finalConfidence,
      });
    }

    // Store learned merchant preference when user corrects or confirms a merchant category
    if (rememberMerchant && learningKey && (isOverride || (hasManualCategory && suggestion.needsConfirmation))) {
      saveMerchantPreference(learningKey, categoryId);
    }

    onClose();
  };

  const selectedCategoryName = categoryById[categoryId]?.name || 'Others';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Expense' : 'Quick Add Expense'}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: 14 }}>
        <div className="form-group">
          <label htmlFor="expense-desc" className="form-label">
            Description *
          </label>
          <input
            id="expense-desc"
            type="text"
            className="form-input"
            placeholder="e.g., Domino's Pizza, Delhi Metro, Netflix"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setErrors((prev) => ({ ...prev, description: undefined, confirmation: undefined }));
            }}
            autoFocus
          />
          {errors.description && <span className="form-error">{errors.description}</span>}
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="expense-amount" className="form-label">
              Amount ({state.settings?.currency || 'INR'}) *
            </label>
            <input
              id="expense-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              className="form-input tabular-nums"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {errors.amount && <span className="form-error">{errors.amount}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="expense-date" className="form-label">
              Date *
            </label>
            <input
              id="expense-date"
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            {errors.date && <span className="form-error">{errors.date}</span>}
          </div>
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="expense-merchant" className="form-label">
              Merchant (optional)
            </label>
            <input
              id="expense-merchant"
              type="text"
              className="form-input"
              placeholder="e.g., Domino's, Amazon"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="expense-category" className="form-label">
              Category *
            </label>
            <select
              id="expense-category"
              className="form-select"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.categoryId && <span className="form-error">{errors.categoryId}</span>}
          </div>
        </div>

        {/* Auto-Categorization Feedback Banner */}
        {!isEditing && description.trim().length > 0 && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: suggestion.needsConfirmation && !hasManualCategory
                ? 'var(--status-warning-soft)'
                : 'var(--bg-surface-subtle)',
              display: 'grid',
              gap: 8,
              fontSize: '0.84rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {suggestion.needsConfirmation && !hasManualCategory ? (
                  <AlertCircle size={16} color="var(--status-warning)" />
                ) : (
                  <Sparkles size={16} color="var(--brand-primary)" />
                )}
                <span>
                  {hasManualCategory
                    ? `Category selected: ${selectedCategoryName}`
                    : suggestion.reason === 'learned-merchant'
                    ? `Matched learned preference ("${suggestion.matchedTerm}")`
                    : suggestion.reason === 'keyword-rule'
                    ? `Matched rule ("${suggestion.matchedTerm}")`
                    : suggestion.reason === 'category-name'
                    ? `Matched category keyword ("${suggestion.matchedTerm}")`
                    : 'No rule matched — please confirm category'}
                </span>
              </div>

              <Badge
                tone={
                  hasManualCategory
                    ? 'success'
                    : suggestion.confidence === 'high'
                    ? 'success'
                    : suggestion.confidence === 'medium'
                    ? 'info'
                    : 'warning'
                }
              >
                {hasManualCategory ? 'confirmed' : `${suggestion.confidence} confidence`}
              </Badge>
            </div>

            {suggestion.needsConfirmation && !hasManualCategory && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={lowConfidenceConfirmed}
                  onChange={(e) => {
                    setLowConfidenceConfirmed(e.target.checked);
                    setErrors((prev) => ({ ...prev, confirmation: undefined }));
                  }}
                />
                <span>
                  Confirm saving under <strong>{selectedCategoryName}</strong>
                </span>
              </label>
            )}

            {(isOverride || (hasManualCategory && suggestion.needsConfirmation)) && learningKey && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={rememberMerchant}
                  onChange={(e) => setRememberMerchant(e.target.checked)}
                />
                <span>
                  Remember <strong>&ldquo;{learningKey}&rdquo;</strong> →{' '}
                  <strong>{selectedCategoryName}</strong> for future expenses
                </span>
              </label>
            )}

            {errors.confirmation && <span className="form-error">{errors.confirmation}</span>}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {isEditing ? 'Save Changes' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
