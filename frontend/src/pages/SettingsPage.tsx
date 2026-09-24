import { useRef } from 'react';
import { api } from '../lib/api';
import { useTheme } from '../lib/theme';

export function SettingsPage() {
  const { theme, toggle } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);

  const importDb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('Importul va înlocui baza de date curentă (există backup automat). Continui?')) {
      e.target.value = '';
      return;
    }
    try {
      await api.backup.import(file);
      alert('Import reușit. Reîncarcă aplicația pentru a vedea datele noi.');
      window.location.reload();
    } catch (err) {
      alert('Import eșuat: ' + (err as Error).message);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Setări</h1>
          <div className="sub">Preferințe locale și gestionarea bazei de date.</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-title">Aspect</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 500 }}>Temă</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Curent: {theme === 'light' ? 'Light' : 'Dark'}
            </div>
          </div>
          <button className="btn" onClick={toggle}>
            Comută la {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-title">Backup și restore</div>
        <p style={{ marginTop: 0, color: 'var(--text-muted)', fontSize: 13 }}>
          Baza SQLite este stocată local în <code>data/archive.db</code>. La fiecare pornire a aplicației se creează un
          backup automat în folderul <code>backups/</code> (se păstrează ultimele 10).
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn btn-primary" href={api.backup.exportUrl}>
            ⬇ Exportă baza (.db)
          </a>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            ⬆ Importă baza
          </button>
          <input
            type="file"
            ref={fileRef}
            accept=".db"
            style={{ display: 'none' }}
            onChange={importDb}
          />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-title">Export în alte formate</div>
        <p style={{ marginTop: 0, color: 'var(--text-muted)', fontSize: 13 }}>
          Datele tale în format ușor de citit/integrat cu alte unelte.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn" href={api.exportAllJsonUrl}>
            ⬇ Tot (JSON)
          </a>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
          Pentru export PDF per clasă, mergi la <strong>Rapoarte</strong> din meniul lateral.
        </div>
      </div>

      <div className="card">
        <div className="section-title">Despre</div>
        <div className="kv">
          <span className="k">Versiune</span>
          <span className="v">1.0.0</span>
          <span className="k">Stocare</span>
          <span className="v">SQLite local</span>
          <span className="k">Backend</span>
          <span className="v">Node + Express</span>
          <span className="k">Frontend</span>
          <span className="v">React + Vite</span>
        </div>
      </div>
    </>
  );
}
