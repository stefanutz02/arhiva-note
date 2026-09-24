import { useEffect, useState } from 'react';

export function isoToRo(iso: string): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return `${m[3]}.${m[2]}.${m[1]}`;
}

export function roToIso(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return null;
  const d = m[1].padStart(2, '0');
  const mo = m[2].padStart(2, '0');
  const y = m[3];
  const date = new Date(`${y}-${mo}-${d}T00:00:00`);
  if (isNaN(date.getTime())) return null;
  if (date.getDate() !== Number(d) || date.getMonth() + 1 !== Number(mo)) return null;
  return `${y}-${mo}-${d}`;
}

export function DateInput({
  value,
  onChange,
  placeholder = 'zz.ll.aaaa',
  ...rest
}: {
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(isoToRo(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(isoToRo(value));
  }, [value]);

  const handle = (raw: string) => {
    // allow only digits and dots, max 10 chars (dd.mm.yyyy)
    let cleaned = raw.replace(/[^\d.]/g, '').slice(0, 10);
    // Auto-insert dots after dd and after mm if user is typing
    if (text.length < cleaned.length) {
      const digits = cleaned.replace(/\./g, '');
      if (digits.length >= 4 && cleaned.indexOf('.') === -1) {
        cleaned = `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 8)}`;
      } else if (cleaned.length === 2 && !cleaned.includes('.')) {
        cleaned = cleaned + '.';
      } else if (cleaned.length === 5 && cleaned.split('.').length === 2) {
        cleaned = cleaned + '.';
      }
    }
    setText(cleaned);
    const iso = roToIso(cleaned);
    if (iso) {
      setInvalid(false);
      onChange(iso);
    } else if (cleaned === '') {
      setInvalid(false);
      onChange('');
    } else {
      setInvalid(cleaned.length >= 10);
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
        const iso = roToIso(text);
        if (text && !iso) setInvalid(true);
      }}
    />
  );
}
