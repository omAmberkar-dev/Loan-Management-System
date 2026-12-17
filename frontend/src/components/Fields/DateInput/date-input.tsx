import { useEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Calendar } from 'lucide-react';
import { displayToIso, isoToDisplay, maskDisplayDate } from '../../../utils/dates.ts';
import { controlClass } from '../controlClass.ts';

interface DateInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string;
  onChange: (iso: string) => void;
  error?: string | boolean;
}

/*
 * Date field: type dd-mm-yyyy (the dashes appear as you type) or pick from the browser's calendar.
 * `value` and `onChange` use ISO yyyy-mm-dd, or '' when empty or not a real date.
 */
export default function DateInput({ value, onChange, error, disabled, id, ...props }: DateInputProps) {
  const [text, setText] = useState(isoToDisplay(value));
  const picker = useRef<HTMLInputElement>(null);

  // Follow the value only when it changed from outside: it already equals what the typed text reads as, otherwise.
  useEffect(() => {
    setText((current) => (displayToIso(current) === value ? current : isoToDisplay(value)));
  }, [value]);

  const handleText = (raw: string) => {
    const masked = maskDisplayDate(raw);
    setText(masked);
    onChange(displayToIso(masked));
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="dd-mm-yyyy"
        maxLength={10}
        autoComplete="off"
        disabled={disabled}
        value={text}
        onChange={(e) => handleText(e.target.value)}
        onBlur={() => setText(isoToDisplay(value))}
        aria-invalid={!!error}
        className={[controlClass, 'pr-8', error ? 'border-error' : 'border-line-strong'].join(' ')}
        {...props}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label="Open calendar"
        onClick={() => picker.current?.showPicker?.()}
        className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-xs text-ink-secondary hover:text-primary disabled:opacity-40"
      >
        <Calendar size={15} aria-hidden="true" />
      </button>
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}
