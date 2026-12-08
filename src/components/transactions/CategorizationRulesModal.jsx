import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext.jsx';
import { Modal } from '../common/Modal.jsx';
import { Button } from '../common/Button.jsx';
import { Badge } from '../common/Badge.jsx';

export function CategorizationRulesModal({ isOpen, onClose }) {
  const {
    state,
    addKeywordRule,
    deleteKeywordRule,
    deleteMerchantPreference,
  } = useFinance();

  const [keyword, setKeyword] = useState('');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id || 'food');
  const [error, setError] = useState('');

  const categoryById = Object.fromEntries(state.categories.map((c) => [c.id, c]));
  const learnedEntries = Object.entries(state.merchantPreferences || {});

  const handleAddRule = (event) => {
    event.preventDefault();
    const trimmed = keyword.trim();
    if (trimmed.length < 2) {
      setError('Enter a keyword with at least 2 characters.');
      return;
    }
    addKeywordRule(trimmed, categoryId);
    setKeyword('');
    setError('');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Auto-Categorization Rules">
      <div style={{ display: 'grid', gap: 18 }}>
        <form onSubmit={handleAddRule} style={{ display: 'grid', gap: 10 }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Add a keyword rule so matching descriptions are categorized automatically.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              type="text"
              className="form-input"
              style={{ flex: '1 1 160px' }}
              placeholder="Keyword (e.g., starbucks, rapido)"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setError('');
              }}
            />
            <select
              aria-label="Rule category"
              className="form-select"
              style={{ width: 'auto', minWidth: 135 }}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <Button type="submit" variant="primary">
              <Plus size={16} /> Add
            </Button>
          </div>
          {error && <span className="form-error">{error}</span>}
        </form>

        {/* Learned Merchant Preferences */}
        <div style={{ display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.92rem', fontWeight: 700 }}>
            Learned Merchant Preferences ({learnedEntries.length})
          </h3>
          {learnedEntries.length === 0 ? (
            <p className="form-hint">
              No learned preferences yet. Override a suggested category when adding an expense to
              teach PaisaIQ.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
              {learnedEntries.map(([merchantKey, catId]) => (
                <div
                  key={merchantKey}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-app)',
                    fontSize: '0.86rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong>{merchantKey}</strong>
                    <span>→</span>
                    <Badge tone="success">{categoryById[catId]?.name || catId}</Badge>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    aria-label={`Remove learned preference for ${merchantKey}`}
                    onClick={() => deleteMerchantPreference(merchantKey)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Configurable Keyword Rules */}
        <div style={{ display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.92rem', fontWeight: 700 }}>
            Keyword Rules ({state.keywordRules.length})
          </h3>
          <div style={{ display: 'grid', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
            {state.keywordRules.map((rule) => (
              <div
                key={`${rule.keyword}_${rule.categoryId}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-app)',
                  fontSize: '0.86rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <code>{rule.keyword}</code>
                  <span>→</span>
                  <Badge>{categoryById[rule.categoryId]?.name || rule.categoryId}</Badge>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  aria-label={`Delete rule ${rule.keyword}`}
                  onClick={() => deleteKeywordRule(rule.keyword)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
