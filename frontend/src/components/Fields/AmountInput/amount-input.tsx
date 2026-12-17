import { useState } from 'react';
import { TextInput } from '../Field';
import { indian, parseAmount } from '../../../utils/amount.ts';

/*
 * An amount field: the operator types 1L, 10K, 1 crore or 20,00,000; the value kept is the plain number.
 * While the field is focused the typed text is shown; on leaving it, the amount is shown in Indian grouping.
 * An unreadable entry is flagged and not stored, so the last readable value remains.
 */
interface AmountInputProps {
  id?: string;
  label: string;
  value: string;
  onChange: (plain: string) => void;
  placeholder?: string;
  dense?: boolean;
}

export default function AmountInput({ id, label, value, onChange, placeholder, dense }: AmountInputProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = typed ?? (value === '' ? '' : indian(Number(value)));

  return (
    <TextInput
      id={id}
      dense={dense}
      aria-label={label}
      inputMode="decimal"
      placeholder={placeholder ?? 'e.g. 10L or 10,00,000'}
      value={shown}
      error={error ?? undefined}
      title={error ?? undefined}
      onFocus={() => setTyped(value === '' ? '' : String(Number(value)))}
      onChange={(e) => {
        const text = e.target.value;
        setTyped(text);
        const parsed = parseAmount(text);
        setError(parsed.error ?? null);
        if (!parsed.error) onChange(parsed.value == null ? '' : String(parsed.value));
      }}
      onBlur={() => {
        if (!error) setTyped(null);
      }}
    />
  );
}
