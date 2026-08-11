import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

/**
 * 駅データ.jp CSV -> Cloudflare D1 洗い替え(全件入れ替え)スクリプト。
 *
 *   npm run seed
 *
 * csv/ 配下の最新CSV(ファイル名末尾の日付が最大のもの)を prefix ごとに選び、
 * 各テーブルを DELETE してから一括 INSERT する。
 * 接続先は .env の CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_DATABASE_ID / CLOUDFLARE_D1_TOKEN
 * (= wrangler.jsonc の train-db と同一のリモートD1) を D1 REST API 経由で使用する。
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const CSV_DIR = resolve(__dirname, "../csv");
const INSERT_BATCH = 200; // 1リクエストあたりのINSERT行数

type ColType = "int" | "real" | "text";
type ColSpec = { csv: string; col: string; type: ColType };

// テーブル定義: CSVファイル名prefix, テーブル名, カラム(csvヘッダー名 -> DBカラム名 / 型)。
// フリー版で欠けるカラムがあってもCSVヘッダーに存在する列だけを取り込む。
const TABLES: {
  prefix: string;
  table: string;
  columns: ColSpec[];
}[] = [
  {
    prefix: "company",
    table: "companies",
    columns: [
      { csv: "company_cd", col: "company_cd", type: "int" },
      { csv: "rr_cd", col: "rr_cd", type: "int" },
      { csv: "company_name", col: "company_name", type: "text" },
      { csv: "company_name_k", col: "company_name_k", type: "text" },
      { csv: "company_name_h", col: "company_name_h", type: "text" },
      { csv: "company_name_r", col: "company_name_r", type: "text" },
      { csv: "company_url", col: "company_url", type: "text" },
      { csv: "company_type", col: "company_type", type: "int" },
      { csv: "e_status", col: "e_status", type: "int" },
      { csv: "e_sort", col: "e_sort", type: "int" },
    ],
  },
  {
    prefix: "line",
    table: "lines",
    columns: [
      { csv: "line_cd", col: "line_cd", type: "int" },
      { csv: "company_cd", col: "company_cd", type: "int" },
      { csv: "line_name", col: "line_name", type: "text" },
      { csv: "line_name_k", col: "line_name_k", type: "text" },
      { csv: "line_name_h", col: "line_name_h", type: "text" },
      { csv: "line_color_c", col: "line_color_c", type: "text" },
      { csv: "line_color_t", col: "line_color_t", type: "text" },
      { csv: "line_type", col: "line_type", type: "int" },
      { csv: "lon", col: "lon", type: "real" },
      { csv: "lat", col: "lat", type: "real" },
      { csv: "zoom", col: "zoom", type: "int" },
      { csv: "e_status", col: "e_status", type: "int" },
      { csv: "e_sort", col: "e_sort", type: "int" },
    ],
  },
  {
    prefix: "station",
    table: "stations",
    columns: [
      { csv: "station_cd", col: "station_cd", type: "int" },
      { csv: "station_g_cd", col: "station_g_cd", type: "int" },
      { csv: "station_name", col: "station_name", type: "text" },
      { csv: "station_name_k", col: "station_name_k", type: "text" },
      { csv: "station_name_r", col: "station_name_r", type: "text" },
      { csv: "line_cd", col: "line_cd", type: "int" },
      { csv: "pref_cd", col: "pref_cd", type: "int" },
      { csv: "post", col: "post", type: "text" },
      { csv: "address", col: "address", type: "text" },
      { csv: "lon", col: "lon", type: "real" },
      { csv: "lat", col: "lat", type: "real" },
      { csv: "open_ymd", col: "open_ymd", type: "text" },
      { csv: "close_ymd", col: "close_ymd", type: "text" },
      { csv: "e_status", col: "e_status", type: "int" },
      { csv: "e_sort", col: "e_sort", type: "int" },
    ],
  },
  {
    prefix: "join",
    table: "station_joins",
    columns: [
      { csv: "line_cd", col: "line_cd", type: "int" },
      { csv: "station_cd1", col: "station_cd1", type: "int" },
      { csv: "station_cd2", col: "station_cd2", type: "int" },
    ],
  },
];

// --- CSV パーサ (ダブルクォート/改行/カンマ対応の最小実装) ---
function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  const text = content.replace(/^﻿/, ""); // BOM除去

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      // 末尾空行はスキップ
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== "") rows.push(row);
  }
  return rows;
}

function pickLatestCsv(prefix: string): string {
  const matches = readdirSync(CSV_DIR)
    .filter((f) => f.startsWith(prefix) && f.endsWith(".csv"))
    .sort(); // ファイル名に日付(YYYYMMDD)を含むため辞書順=新しい順
  if (matches.length === 0) {
    throw new Error(`csv/ に ${prefix}*.csv が見つかりません`);
  }
  return matches[matches.length - 1];
}

function sqlLiteral(value: string, type: ColType): string {
  const v = value.trim();
  if (v === "") return "NULL";
  if (type === "int" || type === "real") {
    // 数値として不正なら NULL 扱い
    if (!/^-?\d+(\.\d+)?$/.test(v)) return "NULL";
    return v;
  }
  return `'${v.replace(/'/g, "''")}'`;
}

const DRY_RUN = process.env.DRY_RUN === "1";

async function d1Query(sql: string): Promise<void> {
  if (DRY_RUN) {
    console.log(`  [dry-run] ${sql.slice(0, 60)}... (${sql.length} bytes)`);
    return;
  }
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.CLOUDFLARE_DATABASE_ID;
  const token = process.env.CLOUDFLARE_D1_TOKEN;
  if (!accountId || !databaseId || !token) {
    throw new Error(
      "環境変数 CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_DATABASE_ID / CLOUDFLARE_D1_TOKEN が未設定です",
    );
  }
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql }),
  });
  const json = (await res.json()) as {
    success: boolean;
    errors?: { code: number; message: string }[];
  };
  if (!res.ok || !json.success) {
    const msg = json.errors?.map((e) => `${e.code}: ${e.message}`).join(", ");
    throw new Error(`D1クエリ失敗 (HTTP ${res.status}): ${msg ?? "unknown"}`);
  }
}

async function seedTable(spec: (typeof TABLES)[number]): Promise<void> {
  const file = pickLatestCsv(spec.prefix);
  const rows = parseCsv(readFileSync(join(CSV_DIR, file), "utf-8"));
  if (rows.length === 0) throw new Error(`${file} が空です`);

  const header = rows[0].map((h) => h.trim());
  // CSVヘッダーに存在するカラムだけを対象にする(フリー版差異に対応)
  const cols = spec.columns.filter((c) => header.includes(c.csv));
  const idx = cols.map((c) => header.indexOf(c.csv));
  const dataRows = rows.slice(1);

  console.log(
    `[${spec.table}] ${file}: ${dataRows.length}行 / ${cols.length}カラム を洗い替え`,
  );

  // 洗い替え: 全削除
  await d1Query(`DELETE FROM ${spec.table};`);

  const colList = cols.map((c) => c.col).join(", ");
  for (let start = 0; start < dataRows.length; start += INSERT_BATCH) {
    const batch = dataRows.slice(start, start + INSERT_BATCH);
    const values = batch
      .map((r) => {
        const cells = cols.map((c, j) => sqlLiteral(r[idx[j]] ?? "", c.type));
        return `(${cells.join(", ")})`;
      })
      .join(", ");
    await d1Query(
      `INSERT INTO ${spec.table} (${colList}) VALUES ${values};`,
    );
    console.log(
      `  ...${Math.min(start + INSERT_BATCH, dataRows.length)}/${dataRows.length}`,
    );
  }
}

async function main(): Promise<void> {
  for (const spec of TABLES) {
    await seedTable(spec);
  }
  console.log("完了: 全テーブルの洗い替えが終了しました。");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
