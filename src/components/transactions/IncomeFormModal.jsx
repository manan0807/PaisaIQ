import { useEffect, useState } from 'react';
import { useFinance } from '../../context/FinanceContext.jsx';
import { getTodayISO } from '../../utils/formatters.js';
import { Modal } from '../common/Modal.jsx';
import { Button } from '../common/Button.jsx';

export function IncomeFormModal({ isOpen, onClose }) {
  const { state, addIncome } = useFinance();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setDescription('');
    setAmount('');
    setDate(getTodayISO());
    setErrors({});
  }, [isOpen]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const num = Number(amount);

    if (!description.trim()) {
      nextErrors.description = 'Please enter an income source.';
    }
    if (!Number.isFinite(num) || num <= 0) {
      nextErrors.amount = 'Amount must be greater than 0.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = 'Please choose a valid date.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    addIncome({ description, amount: num, date });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Income">
      <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: 14 }}>
        <div className="form-group">
          <label htmlFor="income-desc" className="form-label">
            Source / Description *
          </label>
          <input
            id="income-desc"
            type="text"
            className="form-input"
            placeholder="e.g., Monthly Allowance, Stipend, Freelance"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            autoFocus
          />
          {errors.description && <span className="form-error">{errors.description}</span>}
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <div className="form-group">
            <label htmlFor="income-amount" className="form-label">
              Amount ({state.settings?.currency || 'INR'}) *
            </label>
            <input
              id="income-amount"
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
            <label htmlFor="income-date" className="form-label">
              Date *
            </label>
            <input
              id="income-date"
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            {errors.date && <span className="form-error">{errors.date}</span>}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save Income
          </Button>
        </div>
      </form>
    </Modal>
  );
}
