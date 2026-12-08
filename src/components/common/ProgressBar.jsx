import { clampPercentage } from '../../utils/formatters.js';
import './ProgressBar.css';

export function ProgressBar({ value = 0, tone = 'healthy', label = 'Progress' }) {
  const safePercent = clampPercentage(value);

  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(safePercent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`progress-fill progress-${tone}`}
        style={{ width: `${safePercent}%` }}
      />
    </div>
  );
}
