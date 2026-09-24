import { db } from './db';

export type AuditEntry = {
  action: string;
  entity: string;
  entityId?: number | null;
  classId?: number | null;
  oldValue?: unknown;
  newValue?: unknown;
};

const insert = db.prepare(`
  INSERT INTO audit_log (action, entity, entity_id, class_id, old_value, new_value)
  VALUES (@action, @entity, @entity_id, @class_id, @old_value, @new_value)
`);

export function audit(entry: AuditEntry): void {
  insert.run({
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId ?? null,
    class_id: entry.classId ?? null,
    old_value: entry.oldValue === undefined ? null : JSON.stringify(entry.oldValue),
    new_value: entry.newValue === undefined ? null : JSON.stringify(entry.newValue),
  });
}

export function listAudit(classId?: number, limit = 500) {
  if (classId) {
    return db
      .prepare(`SELECT * FROM audit_log WHERE class_id = ? ORDER BY id DESC LIMIT ?`)
      .all(classId, limit);
  }
  return db.prepare(`SELECT * FROM audit_log ORDER BY id DESC LIMIT ?`).all(limit);
}
