/** The tables this screen created, with the secret that proves it. Kept so a refresh or a crash doesn't lose control of a game. */
export interface BoardTable {
  code: string;
  secret: string;
  /** This board's public id at that table: it runs the table for as long as the room's `hostId` is this. */
  hostId: string;
  createdAt: number;
}

const KEY = "blobs:board-tables";
/** Rooms are deleted a day after they were last used. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_TABLES = 5;

const isTable = (t: unknown): t is BoardTable => {
  const x = t as BoardTable;
  return !!x && typeof x.code === "string" && typeof x.secret === "string" && typeof x.hostId === "string" && typeof x.createdAt === "number";
};

/** Newest first, without any that must have expired. */
export function parseTables(raw: string | null, now: number): BoardTable[] {
  try {
    const list = JSON.parse(raw ?? "[]") as unknown;
    return Array.isArray(list) ? list.filter(isTable).filter((t) => now - t.createdAt < MAX_AGE_MS).slice(0, MAX_TABLES) : [];
  } catch {
    return [];
  }
}

// Private windows can't store anything, so the list is kept in memory as well.
let memory: BoardTable[] | null = null;

export function boardTables(): BoardTable[] {
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // storage blocked
  }
  return (memory = parseTables(raw, Date.now()));
}

function save(tables: BoardTable[]): void {
  memory = tables.slice(0, MAX_TABLES);
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // storage blocked: it lasts for this visit
  }
}

export const rememberTable = (table: BoardTable): void => save([table, ...boardTables().filter((t) => t.code !== table.code)]);
export const forgetTable = (code: string): void => save(boardTables().filter((t) => t.code !== code));
export const tableFor = (code: string): BoardTable | null => boardTables().find((t) => t.code === code) ?? null;
