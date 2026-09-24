import { Fragment, useEffect, useState } from 'react';
import { api, AuditEntry } from '../lib/api';
import { formatDateTimeRo } from '../lib/format';

const ACTION_LABEL: Record<string, string> = {
  create: 'creare',
  update: 'modificare',
  delete: 'ștergere',
  motivate: 'motivare',
  export: 'export',
};

const ENTITY_LABEL: Record<string, string> = {
  class: 'clasă',
  subject: 'materie',
  grade: 'notă',
  absence: 'absență',
  period: 'perioadă',
  schedule: 'orar',
  report_pdf: 'raport PDF',
  database: 'bază date',
};

function prettyJson(s: string | null): string {
  if (!s) return '—';
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

export function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState('');

  useEffect(() => {
    api.audit.list().then(setEntries);
  }, []);

  const filtered = entries.filter((e) => {
    if (!filter) return true;
    const txt = `${e.action} ${e.entity} ${e.old_value ?? ''} ${e.new_value ?? ''}`.toLowerCase();
    return txt.includes(filter.toLowerCase());
  });

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Audit log</h1>
          <div className="sub">Toate operațiunile efectuate, în ordine cronologică inversă.</div>
        </div>
        <input
          className="input"
          style={{ maxWidth: 280 }}
          placeholder="Caută…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty">Nicio înregistrare.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Data / ora</th>
                <th>Operațiune</th>
                <th>Entitate</th>
                <th>ID</th>
                <th>Detalii</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => {
                const open = expanded.has(e.id);
                return (
                  <Fragment key={e.id}>
                    <tr
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        const next = new Set(expanded);
                        if (open) next.delete(e.id);
                        else next.add(e.id);
                        setExpanded(next);
                      }}
                    >
                      <td>{formatDateTimeRo(e.ts)}</td>
                      <td>
                        <span
                          className={
                            'badge ' +
                            (e.action === 'delete'
                              ? 'danger'
                              : e.action === 'create'
                                ? 'success'
                                : e.action === 'update' || e.action === 'motivate'
                                  ? 'info'
                                  : 'neutral')
                          }
                        >
                          {ACTION_LABEL[e.action] ?? e.action}
                        </span>
                      </td>
                      <td>{ENTITY_LABEL[e.entity] ?? e.entity}</td>
                      <td>{e.entity_id ?? '—'}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {open ? '▾ ascunde' : '▸ extinde'}
                      </td>
                    </tr>
                    {open && (
                      <tr>
                        <td colSpan={5} style={{ background: 'var(--bg)' }}>
                          <div className="two-col">
                            <div>
                              <div className="section-title">Valoare veche</div>
                              <pre style={{ fontSize: 11, whiteSpace: 'pre-wrap', margin: 0 }}>
                                {prettyJson(e.old_value)}
                              </pre>
                            </div>
                            <div>
                              <div className="section-title">Valoare nouă</div>
                              <pre style={{ fontSize: 11, whiteSpace: 'pre-wrap', margin: 0 }}>
                                {prettyJson(e.new_value)}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
