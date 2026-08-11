import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/**
 * 駅データ.jp のマスターデータ用スキーマ。
 * カラムは https://ekidata.jp/doc/ の各仕様書と csv/ 内の実データ(ヘッダー)に準拠。
 * - フリー版CSVでは name_k / name_r / line_color_* 等が空文字になる。
 * - 日付列は "0000-00-00" というプレースホルダを含むため text で保持する。
 */

// 事業者データ (company*.csv)
export const companies = sqliteTable("companies", {
  companyCd: integer("company_cd").primaryKey(),
  rrCd: integer("rr_cd"),
  companyName: text("company_name"),
  companyNameK: text("company_name_k"),
  companyNameH: text("company_name_h"),
  companyNameR: text("company_name_r"),
  companyUrl: text("company_url"),
  companyType: integer("company_type"),
  eStatus: integer("e_status"),
  eSort: integer("e_sort"),
});

// 路線データ (line*.csv)
export const lines = sqliteTable("lines", {
  lineCd: integer("line_cd").primaryKey(),
  companyCd: integer("company_cd"),
  lineName: text("line_name"),
  lineNameK: text("line_name_k"),
  lineNameH: text("line_name_h"),
  lineColorC: text("line_color_c"),
  lineColorT: text("line_color_t"),
  lineType: integer("line_type"),
  lon: real("lon"),
  lat: real("lat"),
  zoom: integer("zoom"),
  eStatus: integer("e_status"),
  eSort: integer("e_sort"),
});

// 駅データ (station*.csv)
export const stations = sqliteTable("stations", {
  stationCd: integer("station_cd").primaryKey(),
  stationGCd: integer("station_g_cd"),
  stationName: text("station_name"),
  stationNameK: text("station_name_k"),
  stationNameR: text("station_name_r"),
  lineCd: integer("line_cd"),
  prefCd: integer("pref_cd"),
  post: text("post"),
  address: text("address"),
  lon: real("lon"),
  lat: real("lat"),
  openYmd: text("open_ymd"),
  closeYmd: text("close_ymd"),
  eStatus: integer("e_status"),
  eSort: integer("e_sort"),
});

// 接続駅データ (join*.csv) — 複合主キー
export const stationJoins = sqliteTable(
  "station_joins",
  {
    lineCd: integer("line_cd").notNull(),
    stationCd1: integer("station_cd1").notNull(),
    stationCd2: integer("station_cd2").notNull(),
  },
  (t) => [primaryKey({ columns: [t.lineCd, t.stationCd1, t.stationCd2] })],
);
