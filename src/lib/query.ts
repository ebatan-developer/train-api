import type { Context } from "hono";

/** クエリ文字列を整数として取得。未指定/不正時は undefined。 */
export function intParam(c: Context, name: string): number | undefined {
  const raw = c.req.query(name);
  if (raw === undefined || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : undefined;
}

/** クエリ文字列を実数として取得。未指定/不正時は undefined。 */
export function floatParam(c: Context, name: string): number | undefined {
  const raw = c.req.query(name);
  if (raw === undefined || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

/** limit/offset を安全な範囲に丸めて取得 (default limit 50, max 200)。 */
export function pagination(c: Context): { limit: number; offset: number } {
  const limitRaw = intParam(c, "limit") ?? 50;
  const offsetRaw = intParam(c, "offset") ?? 0;
  return {
    limit: Math.min(Math.max(limitRaw, 1), 200),
    offset: Math.max(offsetRaw, 0),
  };
}

/** LIKE の部分一致用に特殊文字をエスケープしたパターンを作る。 */
export function likeContains(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}
