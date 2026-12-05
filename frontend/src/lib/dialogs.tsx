// In-app replacements for window.confirm / window.alert:
//   if (await confirmDialog({ title: 'Ștergi nota?', danger: true })) { … }
//   toast('Salvat.')  ·  toast('Import eșuat: …', 'error')
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';

type ConfirmOpts = {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};
type ConfirmReq = ConfirmOpts & { resolve: (v: boolean) => void };
type ToastTone = 'success' | 'error' | 'info';
type ToastItem = { id: number; text: string; tone: ToastTone };

let pushConfirm: ((r: ConfirmReq) => void) | null = null;
let pushToast: ((t: ToastItem) => void) | null = null;
let seq = 0;

export function confirmDialog(opts: ConfirmOpts | string): Promise<boolean> {
  const o = typeof opts === 'string' ? { title: opts } : opts;
  return new Promise((resolve) => {
    if (!pushConfirm) return resolve(window.confirm(o.title));
    pushConfirm({ ...o, resolve });
  });
}

export function toast(text: string, tone: ToastTone = 'success') {
  if (!pushToast) return;
  pushToast({ id: ++seq, text, tone });
}

export function DialogHost() {
  const [req, setReq] = useState<ConfirmReq | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<Element | null>(null);

  useEffect(() => {
    pushConfirm = (r) => {
      lastFocus.current = document.activeElement;
      setReq(r);
    };
    pushToast = (t) => {
      setToasts((xs) => [...xs, t]);
      window.setTimeout(() => setToasts((xs) => xs.filter((x) => x.id !== t.id)), t.tone === 'error' ? 7000 : 4000);
    };
    return () => {
      pushConfirm = null;
      pushToast = null;
    };
  }, []);

  useEffect(() => {
    if (!req) return;
    confirmBtn.current?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [req]);

  const close = (v: boolean) => {
    req?.resolve(v);
    setReq(null);
    (lastFocus.current as HTMLElement | null)?.focus?.();
  };

  return (
    <>
      {req && (
        <div className="modal-backdrop" onMouseDown={() => close(false)}>
          <div
            className="modal modal-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={req.body ? 'confirm-body' : undefined}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={'confirm-icon' + (req.danger ? ' danger' : '')}>
              <Icon name={req.danger ? 'alert' : 'info'} size={20} />
            </div>
            <h2 id="confirm-title">{req.title}</h2>
            {req.body && (
              <p id="confirm-body" className="confirm-body">
                {req.body}
              </p>
            )}
            <div className="modal-actions">
              <button className="btn" onClick={() => close(false)}>
                {req.cancelLabel ?? 'Anulează'}
              </button>
              <button
                ref={confirmBtn}
                className={'btn ' + (req.danger ? 'btn-danger-solid' : 'btn-primary')}
                onClick={() => close(true)}
              >
                {req.confirmLabel ?? 'Confirmă'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={'toast ' + t.tone}>
            <Icon name={t.tone === 'error' ? 'alert' : t.tone === 'info' ? 'info' : 'checkCircle'} size={18} />
            <span>{t.text}</span>
            <button
              className="toast-close"
              aria-label="Închide notificarea"
              onClick={() => setToasts((xs) => xs.filter((x) => x.id !== t.id))}
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
