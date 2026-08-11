import { drizzle } from "drizzle-orm/d1";
import { env } from "cloudflare:workers";
import * as schema from "./schema";

export interface Env {
  DB: D1Database;
}

// Worker全体で共有する Drizzle クライアント。
// クエリは db.select().from(table) 形式のみ使用するため、
// リレーショナルAPI用の schema をコンストラクタに渡す必要はない。
export const db = drizzle(env.DB);
export { schema };
