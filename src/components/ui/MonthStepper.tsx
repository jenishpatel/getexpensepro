import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonthsClamped } from '../../core/formatters.ts';

interface MonthStepperProps {
  id: string;
  label: string;
  month: string;
  onChange: (nextMonth: string) => void;
}

export const MonthStepper: React.FC<MonthStepperProps> = ({ id, label, month, onChange }) => {
  const stepMonth = (delta: number) => {
    const next = addMonthsClamped(`${month}-01`, delta).slice(0, 7);
    onChange(next);
  };

  return (
    <div className="month-stepper">
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <div className="month-stepper-controls">
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous month"
          onClick={() => stepMonth(-1)}
        >
          <ChevronLeft size={16} strokeWidth={2} />
        </button>
        <input
          id={id}
          type="month"
          className="input month-stepper-input"
          value={month}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label="Next month"
          onClick={() => stepMonth(1)}
        >
          <ChevronRight size={16} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
};
