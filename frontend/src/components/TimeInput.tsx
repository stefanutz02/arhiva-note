import { useEffect, useState } from 'react';

export function isValidTime(t: string): boolean {
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(t);
}

export function TimeInput({
  value,
  onChange,
  placeholder = 'HH:MM',
  ...rest
}: {
  value: string;
  onChange: (t: string) => void;
  placeholder?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value || '');
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(value || '');
  }, [value]);

  const handle = (raw: string) => {
    let cleaned = raw.replace(/[^\d:]/g, '').slice(0, 5);
    if (text.length < cleaned.length) {
      const digits = cleaned.replace(/:/g, '');
      if (digits.length >= 3 && cleaned.indexOf(':') === -1) {
        cleaned = `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
      } else if (cleaned.length === 2 && !cleaned.includes(':')) {
        cleaned = cleaned + ':';
      }
    }
    setText(cleaned);
    if (cleaned === '') {
      setInvalid(false);
      onChange('');
      return;
    }
    if (isValidTime(cleaned)) {
      setInvalid(false);
      onChange(cleaned);
    } else {
      setInvalid(cleaned.length >= 5);
    }
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      className={'input' + (invalid ? ' input-invalid' : '')}
      placeholder={placeholder}
      value={text}
      onChange={(e) => handle(e.target.value)}
      onBlur={() => {
        if (text && !isValidTime(text)) setInvalid(true);
      }}
    />
  );
}
