import { useEffect, useState } from 'react';

export function NumberInput({
  value,
  onChange,
  min,
  max,
  placeholder,
  ...rest
}: {
  value: number | '';
  onChange: (n: number | '') => void;
  min?: number;
  max?: number;
  placeholder?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max'>) {
  const [text, setText] = useState(value === '' || value === undefined || value === null ? '' : String(value));

  useEffect(() => {
    setText(value === '' || value === undefined || value === null ? '' : String(value));
  }, [value]);

  const handle = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    setText(cleaned);
    if (cleaned === '') {
      onChange('');
      return;
    }
    // Nu valida min/max în timpul tastării, doar la blur
    onChange(parseInt(cleaned, 10));
  };

  const handleBlur = () => {
    if (text === '') {
      onChange('');
      return;
    }
    let n = parseInt(text, 10);
    if (isNaN(n)) {
      onChange('');
      setText('');
      return;
    }
    if (max !== undefined && n > max) n = max;
    if (min !== undefined && n < min) n = min;
    onChange(n);
    setText(String(n));
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      className="input"
      placeholder={placeholder}
      value={text}
      onChange={(e) => handle(e.target.value)}
      onBlur={handleBlur}
    />
  );
}
