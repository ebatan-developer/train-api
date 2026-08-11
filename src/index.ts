import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { env } from "cloudflare:workers";

export interface Env {
  DB: D1Database;
}

const app = new Hono();
const db = drizzle(env.DB);

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

export default app;

