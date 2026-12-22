import { type LogEntry, RULES_VERSION, SCHEMA, type Session, type Snapshot } from '@root/engine';
import type { Room } from './room.ts';

/** Raise this when the tables or `Meta` change shape. */
const FORMAT = 2;

/** The part of a room that is rewritten on every change. History and log only gain or lose rows. */
interface Meta {
  format: number;
  code: string;
  players: Room['players'];
  nextPlayerId: number;
  rejoins: Room['rejoins'];
  nextRejoinId: number;
  game: Omit<Session, 'history' | 'log'> | null;
}

/** A room that was never created has no tables, and looking for it must not create any. */
export function loadRoom(sql: SqlStorage): Room | null {
  const exists = sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray();
  if (exists.length === 0) return null;
  const read = <T>(query: string) =>
    Array.from(sql.exec<{ json: string }>(query), (r) => JSON.parse(r.json) as T);
  const [meta] = read<Meta>('SELECT json FROM meta');
  if (!meta) return null;
  const { format, code, players, nextPlayerId, rejoins, nextRejoinId, game } = meta;
  const readOnly =
    format !== FORMAT ||
    (game !== null && (game.state.schema !== SCHEMA || game.state.rulesVersion !== RULES_VERSION));
  return {
    code,
    players,
    nextPlayerId,
    rejoins: readOnly ? [] : rejoins,
    nextRejoinId,
    session: game && {
      ...game,
      history: read<Snapshot>('SELECT json FROM snapshots ORDER BY version'),
      log: read<LogEntry>('SELECT json FROM log ORDER BY idx'),
    },
    readOnly,
  };
}

export function lastChanged(sql: SqlStorage): number {
  return sql.exec<{ changed: number }>('SELECT changed FROM meta').one().changed;
}

/** Writes only the difference from `prev`, which must be what is stored now. All of it is saved, or none. */
export function saveRoom(storage: DurableObjectStorage, prev: Room | null, next: Room, now: number) {
  const { sql } = storage;
  storage.transactionSync(() => {
    if (!prev) {
      sql.exec('CREATE TABLE meta (id INTEGER PRIMARY KEY, changed INTEGER NOT NULL, json TEXT NOT NULL)');
      sql.exec('CREATE TABLE snapshots (version INTEGER PRIMARY KEY, json TEXT NOT NULL)');
      sql.exec('CREATE TABLE log (idx INTEGER PRIMARY KEY, json TEXT NOT NULL)');
    }
    const { history = [], log = [], ...game } = next.session ?? {};
    const meta: Meta = {
      format: FORMAT,
      code: next.code,
      players: next.players,
      nextPlayerId: next.nextPlayerId,
      rejoins: next.rejoins,
      nextRejoinId: next.nextRejoinId,
      game: next.session && (game as Meta['game']),
    };
    sql.exec('INSERT OR REPLACE INTO meta VALUES (1, ?, ?)', now, JSON.stringify(meta));

    const before = new Set(prev?.session?.history.map((h) => h.version));
    for (const h of history) {
      if (!before.delete(h.version))
        sql.exec('INSERT INTO snapshots VALUES (?, ?)', h.version, JSON.stringify(h));
    }
    for (const version of before) sql.exec('DELETE FROM snapshots WHERE version = ?', version);

    for (let i = prev?.session?.log.length ?? 0; i < log.length; i++) {
      sql.exec('INSERT INTO log VALUES (?, ?)', i, JSON.stringify(log[i]));
    }
  });
}
