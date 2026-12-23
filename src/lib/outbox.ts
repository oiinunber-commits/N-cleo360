import type { ApplicationRecord } from './spraying';

/**
 * Fila local de aplicações ainda não confirmadas pela nuvem.
 * Um registro só sai daqui quando o servidor confirma o recebimento ou quando é apagado.
 */
const OUTBOX_KEY = 'nucleo360.outbox.v1';
const SCOPE_KEY = 'nucleo360.dataScope.v1';

/** Dados criados sem login, que ainda não pertencem a nenhuma conta. */
export const GUEST_SCOPE = 'guest';

interface OutboxEntry {
  scope: string;
  record: ApplicationRecord;
}

export function scopeKey(uid: string, farmId: string | null): string {
  return farmId ? `farm:${farmId}:${uid}` : `user:${uid}`;
}

/** A quem pertencem os dados que estão salvos neste aparelho. */
export function loadDataScope(): string {
  try {
    return localStorage.getItem(SCOPE_KEY) ?? GUEST_SCOPE;
  } catch {
    return GUEST_SCOPE;
  }
}

export function saveDataScope(scope: string): void {
  try {
    localStorage.setItem(SCOPE_KEY, scope);
  } catch {
    // noop
  }
}

function load(): OutboxEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]') as OutboxEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function save(entries: OutboxEntry[]): void {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(entries));
  } catch {
    // noop
  }
}

export function addToOutbox(scope: string, records: ApplicationRecord[]): void {
  const entries = load();
  const known = new Set(entries.map((e) => `${e.scope}|${e.record.id}`));
  save([
    ...entries,
    ...records.filter((r) => !known.has(`${scope}|${r.id}`)).map((record) => ({ scope, record })),
  ]);
}

export function removeFromOutbox(scope: string, id: string): void {
  save(load().filter((e) => !(e.scope === scope && e.record.id === id)));
}

export function outboxFor(scope: string): ApplicationRecord[] {
  return load()
    .filter((e) => e.scope === scope)
    .map((e) => e.record);
}

/** Junta a lista da nuvem com o que ainda não foi enviado, sem duplicar. */
export function mergeWithOutbox(remote: ApplicationRecord[], scope: string): ApplicationRecord[] {
  const ids = new Set(remote.map((r) => r.id));
  return [...remote, ...outboxFor(scope).filter((r) => !ids.has(r.id))].sort((a, b) =>
    a.recordedAt < b.recordedAt ? 1 : -1,
  );
}
