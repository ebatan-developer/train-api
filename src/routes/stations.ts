import { Hono } from "hono";
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  like,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { db, schema } from "../db/client";
import { floatParam, intParam, likeContains, pagination } from "../lib/query";

const { stations, stationJoins } = schema;
const app = new Hono();

/**
 * GET /stations
 * 駅検索。
 *   q        : 駅名(station_name)の部分一致
 *   pref_cd  : 都道府県コード
 *   line_cd  : 路線コード
 *   e_status : 0運用中/1運用前/2廃止
 *   limit, offset
 */
app.get("/", async (c) => {
  const { limit, offset } = pagination(c);
  const q = c.req.query("q");
  const prefCd = intParam(c, "pref_cd");
  const lineCd = intParam(c, "line_cd");
  const eStatus = intParam(c, "e_status");

  const filters: SQL[] = [];
  if (q) filters.push(like(stations.stationName, likeContains(q)));
  if (prefCd !== undefined) filters.push(eq(stations.prefCd, prefCd));
  if (lineCd !== undefined) filters.push(eq(stations.lineCd, lineCd));
  if (eStatus !== undefined) filters.push(eq(stations.eStatus, eStatus));

  const rows = await db
    .select()
    .from(stations)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(stations.eSort))
    .limit(limit)
    .offset(offset);

  return c.json({ count: rows.length, limit, offset, items: rows });
});

/**
 * GET /stations/nearby
 * 緯度経度から近い駅を検索。
 *   lat, lon  : 基準座標(必須)
 *   radius_km : 検索半径km (default 3, max 50)
 *   limit     : 最大件数 (default 20)
 * bounding-box で粗く絞り込み、haversine で距離計算して近い順に返す。
 */
app.get("/nearby", async (c) => {
  const lat = floatParam(c, "lat");
  const lon = floatParam(c, "lon");
  if (lat === undefined || lon === undefined) {
    return c.json({ error: "lat and lon are required" }, 400);
  }
  const radiusKm = Math.min(floatParam(c, "radius_km") ?? 3, 50);
  const limit = Math.min(intParam(c, "limit") ?? 20, 200);

  // 緯度1度 ≒ 111km。経度は緯度に応じて縮む。
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / (111 * Math.cos((lat * Math.PI) / 180) || 1);

  const candidates = await db
    .select()
    .from(stations)
    .where(
      and(
        eq(stations.eStatus, 0),
        gte(stations.lat, lat - latDelta),
        lte(stations.lat, lat + latDelta),
        gte(stations.lon, lon - lonDelta),
        lte(stations.lon, lon + lonDelta),
      ),
    );

  const withDistance = candidates
    .map((s) => ({
      ...s,
      distance_km: haversineKm(lat, lon, s.lat ?? 0, s.lon ?? 0),
    }))
    .filter((s) => s.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, limit);

  return c.json({ count: withDistance.length, items: withDistance });
});

/**
 * GET /stations/groups/:stationGCd
 * 同一駅グループ(station_g_cd)に属する駅一覧。
 * 乗換駅など複数路線に跨る同じ駅をまとめて取得する用途。
 */
app.get("/groups/:stationGCd{[0-9]+}", async (c) => {
  const stationGCd = Number(c.req.param("stationGCd"));
  const rows = await db
    .select()
    .from(stations)
    .where(eq(stations.stationGCd, stationGCd))
    .orderBy(asc(stations.eSort));
  return c.json({ count: rows.length, items: rows });
});

/** GET /stations/:stationCd — 駅詳細 */
app.get("/:stationCd{[0-9]+}", async (c) => {
  const stationCd = Number(c.req.param("stationCd"));
  const [row] = await db
    .select()
    .from(stations)
    .where(eq(stations.stationCd, stationCd))
    .limit(1);
  if (!row) return c.json({ error: "station not found" }, 404);
  return c.json(row);
});

/**
 * GET /stations/:stationCd/neighbors
 * 接続駅(隣接駅)一覧。station_joins は単方向登録のため両カラムを検索する。
 */
app.get("/:stationCd{[0-9]+}/neighbors", async (c) => {
  const stationCd = Number(c.req.param("stationCd"));

  const joins = await db
    .select()
    .from(stationJoins)
    .where(
      or(
        eq(stationJoins.stationCd1, stationCd),
        eq(stationJoins.stationCd2, stationCd),
      ),
    );

  if (joins.length === 0) return c.json({ count: 0, items: [] });

  // 隣接駅コード -> その接続が属する路線コード
  const neighborLine = new Map<number, number>();
  for (const j of joins) {
    const other = j.stationCd1 === stationCd ? j.stationCd2 : j.stationCd1;
    neighborLine.set(other, j.lineCd);
  }

  const neighborRows = await db
    .select()
    .from(stations)
    .where(inArray(stations.stationCd, [...neighborLine.keys()]));

  const items = neighborRows.map((s) => ({
    ...s,
    via_line_cd: neighborLine.get(s.stationCd),
  }));

  return c.json({ count: items.length, items });
});

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default app;
