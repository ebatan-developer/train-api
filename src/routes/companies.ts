import { Hono } from "hono";
import { and, asc, eq, like, type SQL } from "drizzle-orm";
import { db, schema } from "../db/client";
import { intParam, likeContains, pagination } from "../lib/query";

const { companies, lines } = schema;
const app = new Hono();

/**
 * GET /companies
 * 事業者検索。
 *   q          : 事業者名(company_name)の部分一致
 *   company_type: 0その他/1JR/2大手私鉄/3準大手私鉄
 *   e_status   : 0運用中/1運用前/2廃止
 *   limit, offset
 */
app.get("/", async (c) => {
  const { limit, offset } = pagination(c);
  const q = c.req.query("q");
  const companyType = intParam(c, "company_type");
  const eStatus = intParam(c, "e_status");

  const filters: SQL[] = [];
  if (q) filters.push(like(companies.companyName, likeContains(q)));
  if (companyType !== undefined)
    filters.push(eq(companies.companyType, companyType));
  if (eStatus !== undefined) filters.push(eq(companies.eStatus, eStatus));

  const rows = await db
    .select()
    .from(companies)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(companies.eSort))
    .limit(limit)
    .offset(offset);

  return c.json({ count: rows.length, limit, offset, items: rows });
});

/** GET /companies/:companyCd — 事業者詳細 */
app.get("/:companyCd{[0-9]+}", async (c) => {
  const companyCd = Number(c.req.param("companyCd"));
  const [row] = await db
    .select()
    .from(companies)
    .where(eq(companies.companyCd, companyCd))
    .limit(1);
  if (!row) return c.json({ error: "company not found" }, 404);
  return c.json(row);
});

/** GET /companies/:companyCd/lines — その事業者の路線一覧 */
app.get("/:companyCd{[0-9]+}/lines", async (c) => {
  const companyCd = Number(c.req.param("companyCd"));
  const rows = await db
    .select()
    .from(lines)
    .where(eq(lines.companyCd, companyCd))
    .orderBy(asc(lines.eSort));
  return c.json({ count: rows.length, items: rows });
});

export default app;
