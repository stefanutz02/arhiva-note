import { useRef, useState } from 'react';
import { api, Attachment } from '../lib/api';

function fmtSize(b: number): string {
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1024 / 1024).toFixed(2) + ' MB';
}

function iconFor(filename: string, mime: string): string {
  const f = filename.toLowerCase();
  if (f.endsWith('.pdf') || mime === 'application/pdf') return '📄';
  if (f.endsWith('.doc') || f.endsWith('.docx') || mime.includes('word')) return '📝';
  if (f.endsWith('.ppt') || f.endsWith('.pptx') || mime.includes('presentation')) return '📊';
  if (f.endsWith('.xls') || f.endsWith('.xlsx') || mime.includes('sheet')) return '📈';
  if (mime.startsWith('image/')) return '🖼';
  return '📎';
}

export function Attachments({
  ownerType,
  ownerId,
  items,
  readOnly,
  onChange,
}: {
  ownerType: 'homework' | 'lesson';
  ownerId: number;
  items: Attachment[];
  readOnly?: boolean;
  onChange: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div className="section-title" style={{ margin: 0 }}>
          Documente ({items.length})
        </div>
        {!readOnly && (
          <>
            <input
              ref={fileRef}
              type="file"
              multiple
              style={{ display: 'none' }}
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"
              onChange={async (e) => {
                const fs = Array.from(e.target.files || []);
                if (fs.length === 0) return;
                setBusy(true);
                try {
                  await api.attachments.upload(ownerType, ownerId, fs);
                  onChange();
                } catch (err) {
                  alert('Upload eșuat: ' + (err as Error).message);
                } finally {
                  setBusy(false);
                  if (fileRef.current) fileRef.current.value = '';
                }
              }}
            />
            <button
              className="btn btn-sm"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              {busy ? 'Se încarcă…' : '+ Încarcă fișiere'}
            </button>
          </>
        )}
      </div>

      {items.length === 0 ? (
        <div className="empty" style={{ fontSize: 13 }}>
          Niciun document încărcat.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 6 }}>
          {items.map((a) => (
            <div
              key={a.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 10px',
                border: '1px solid var(--border)',
                borderRadius: 8,
                background: 'var(--bg)',
              }}
            >
              <span style={{ fontSize: 18 }}>{iconFor(a.filename, a.mime)}</span>
              <a
                href={api.attachments.downloadUrl(a.id)}
                target="_blank"
                rel="noreferrer"
                style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {a.filename}
              </a>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{fmtSize(a.size)}</span>
              {!readOnly && (
                <button
                  className="btn btn-sm btn-danger"
                  onClick={async () => {
                    if (confirm(`Ștergi „${a.filename}"?`)) {
                      await api.attachments.remove(a.id);
                      onChange();
                    }
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
