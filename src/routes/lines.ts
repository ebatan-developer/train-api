import { Hono } from "hono";
import { and, asc, eq, like, type SQL } from "drizzle-orm";
import { db, schema } from "../db/client";
import { intParam, likeContains, pagination } from "../lib/query";

const { lines, stations } = schema;
const app = new Hono();

/**
 * GET /lines
 * 路線検索。
 *   q          : 路線名(line_name)の部分一致
 *   company_cd : 事業者で絞り込み
 *   line_type  : 0その他/1新幹線/2一般/3地下鉄/4市電/5モノレール・新交通
 *   e_status   : 0運用中/1運用前/2廃止
 *   limit, offset
 */
app.get("/", async (c) => {
  const { limit, offset } = pagination(c);
  const q = c.req.query("q");
  const companyCd = intParam(c, "company_cd");
  const lineType = intParam(c, "line_type");
  const eStatus = intParam(c, "e_status");

  const filters: SQL[] = [];
  if (q) filters.push(like(lines.lineName, likeContains(q)));
  if (companyCd !== undefined) filters.push(eq(lines.companyCd, companyCd));
  if (lineType !== undefined) filters.push(eq(lines.lineType, lineType));
  if (eStatus !== undefined) filters.push(eq(lines.eStatus, eStatus));

  const rows = await db
    .select()
    .from(lines)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(lines.eSort))
    .limit(limit)
    .offset(offset);

  return c.json({ count: rows.length, limit, offset, items: rows });
});

/** GET /lines/:lineCd — 路線詳細 */
app.get("/:lineCd{[0-9]+}", async (c) => {
  const lineCd = Number(c.req.param("lineCd"));
  const [row] = await db
    .select()
    .from(lines)
    .where(eq(lines.lineCd, lineCd))
    .limit(1);
  if (!row) return c.json({ error: "line not found" }, 404);
  return c.json(row);
});

/** GET /lines/:lineCd/stations — 路線に属する駅一覧(駅順) */
app.get("/:lineCd{[0-9]+}/stations", async (c) => {
  const lineCd = Number(c.req.param("lineCd"));
  const rows = await db
    .select()
    .from(stations)
    .where(eq(stations.lineCd, lineCd))
    .orderBy(asc(stations.eSort));
  return c.json({ count: rows.length, items: rows });
});

export default app;
