# train-api

[駅データ.jp](https://ekidata.jp/) の鉄道マスターデータ（事業者・路線・駅・接続駅）を検索できる REST API です。
[Hono](https://hono.dev/) + [Cloudflare Workers](https://workers.cloudflare.com/) + [Cloudflare D1](https://developers.cloudflare.com/d1/) + [Drizzle ORM](https://orm.drizzle.team/) で構成されています。

## 特徴

- 🚉 駅・路線・事業者の**部分一致検索**と各種コードでの絞り込み
- 📍 緯度経度からの**近隣駅検索**（距離順）
- 🔁 接続駅（隣接駅）・同一駅グループ（乗換駅）の取得
- 📖 **Swagger UI / OpenAPI** による API ドキュメント同梱
- ⚡ Cloudflare エッジでの**レスポンスキャッシュ**
- 🔄 CSV からの**洗い替え（全件入れ替え）**スクリプト同梱

## 技術スタック

| 領域 | 使用技術 |
| --- | --- |
| ランタイム | Cloudflare Workers |
| Web フレームワーク | Hono |
| データベース | Cloudflare D1 (SQLite) |
| ORM / マイグレーション | Drizzle ORM / Drizzle Kit |
| API ドキュメント | `@hono/swagger-ui` (OpenAPI 3.0) |

## 前提条件

- [Node.js](https://nodejs.org/) 18 以上
- [Cloudflare アカウント](https://dash.cloudflare.com/sign-up)（無料プランで可）

## セットアップ

### 1. リポジトリの取得と依存インストール

```sh
git clone <this-repo-url>
cd train-api
npm install
```

### 2. CSV データを入手して `csv/` に配置

> ⚠️ **本リポジトリに CSV データは含まれていません**（`csv/` は `.gitignore` 済み）。
> 駅データ.jp の利用規約に同意のうえ、ご自身でダウンロードして配置してください。

1. [駅データ.jp](https://ekidata.jp/) にアクセスし、会員登録・[利用規約](https://ekidata.jp/agreement.php)への同意を行う
2. [ダウンロードページ](https://ekidata.jp/dl/) から以下の CSV を取得する
3. ダウンロードした CSV をリポジトリの **`csv/` ディレクトリ**に置く

配置するファイルは以下の 4 種類です（ファイル名の日付部分は取得時期により異なります）。

| データ | ファイル名の例 | 内容 |
| --- | --- | --- |
| 事業者 | `company20260409.csv` | 鉄道事業者 |
| 路線 | `line20260618free.csv` | 路線 |
| 駅 | `station20260731free.csv` | 駅 |
| 接続駅 | `join20260618.csv` | 隣接駅の接続関係 |

> 💡 ファイル名の**先頭（`company` / `line` / `station` / `join`）で種別を判定**し、
> 同じ種別が複数ある場合は**ファイル名が最新（辞書順で最大）のもの**を自動採用します。
> 無料版（`free`）・有料版のどちらの CSV でも動作します。

### 3. 環境変数の設定

`.env.example` をコピーして `.env` を作成し、Cloudflare の情報を記入します。

```sh
cp .env.example .env
```

| 変数 | 取得方法 |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | `npx wrangler whoami` または ダッシュボード |
| `CLOUDFLARE_DATABASE_ID` | 次の手順で作成する D1 の ID |
| `CLOUDFLARE_D1_TOKEN` | ダッシュボードの **My Profile > API Tokens** で D1 編集権限を持つトークンを発行 |

### 4. D1 データベースの作成

```sh
npx wrangler d1 create train-db
```

出力された `database_id` を以下 2 箇所に反映します。

- `wrangler.jsonc` の `d1_databases[].database_id`
- `.env` の `CLOUDFLARE_DATABASE_ID`

### 5. マイグレーション（テーブル作成）

```sh
# スキーマからマイグレーションを生成（drizzle/ に出力）
npm run db:generate

# リモート D1 に適用
npm run db:migrate
```

ローカル開発用 DB（`.wrangler/`）にも適用する場合:

```sh
npx wrangler d1 execute train-db --local --file=drizzle/<timestamp>_<name>/migration.sql
```

### 6. データ投入（洗い替え）

```sh
# 事前確認: 実際には書き込まず、生成される SQL を確認
DRY_RUN=1 npm run seed

# 本実行: 各テーブルを全削除してから CSV を一括投入
npm run seed
```

> `seed` は `.env` の認証情報を使い **リモートの D1** に対して実行されます。

### 7. 開発サーバーの起動

```sh
npm run dev
```

- API ドキュメント（Swagger UI）: http://localhost:8787/
- OpenAPI 仕様（JSON）: http://localhost:8787/openapi.json

### 8. デプロイ

```sh
npm run deploy
```

## API エンドポイント

| メソッド / パス | 説明 |
| --- | --- |
| `GET /companies` | 事業者検索（`q`, `company_type`, `e_status`, `limit`, `offset`） |
| `GET /companies/:companyCd` | 事業者詳細 |
| `GET /companies/:companyCd/lines` | 事業者に属する路線一覧 |
| `GET /lines` | 路線検索（`q`, `company_cd`, `line_type`, `e_status`, `limit`, `offset`） |
| `GET /lines/:lineCd` | 路線詳細 |
| `GET /lines/:lineCd/stations` | 路線に属する駅一覧（駅順） |
| `GET /stations` | 駅検索（`q`, `pref_cd`, `line_cd`, `e_status`, `limit`, `offset`） |
| `GET /stations/nearby` | 近隣駅検索（`lat`, `lon`, `radius_km`, `limit`） |
| `GET /stations/groups/:stationGCd` | 同一駅グループ（乗換駅）の一覧 |
| `GET /stations/:stationCd` | 駅詳細 |
| `GET /stations/:stationCd/neighbors` | 接続駅（隣接駅）一覧 |

### 例

```sh
# 「東京」を含む駅を検索
curl "http://localhost:8787/stations?q=東京&limit=5"

# 東京駅付近 1km の駅を距離順に取得
curl "http://localhost:8787/stations/nearby?lat=35.681391&lon=139.766103&radius_km=1"

# 路線コード 11302（JR山手線）の駅一覧
curl "http://localhost:8787/lines/11302/stations"
```

## キャッシュ

データ系エンドポイント（`/companies`, `/lines`, `/stations` 配下）には `hono/cache`（Cloudflare Cache API）を適用し、`Cache-Control: public, max-age=86400` を付与しています。

> ℹ️ Cloudflare の Cache API は**カスタムドメイン / ルート**でのみ有効です。
> `*.workers.dev` や `wrangler dev`（ローカル）では動作しません（ヘッダーは付与されます）。

データを洗い替えした後にキャッシュを即時破棄したい場合は、`src/index.ts` の `cacheName`（`train-api-v1`）の版数を上げるか、Cloudflare ダッシュボード / API でパージしてください。

## データの更新（洗い替え）

新しい CSV を駅データ.jp から取得し `csv/` に上書き配置したうえで、再度 `npm run seed` を実行してください。旧データは全削除され最新 CSV で置き換わります。

## プロジェクト構成

```
src/
├── index.ts          # エントリポイント（ルーティング / キャッシュ / Swagger UI）
├── openapi.ts        # OpenAPI 3.0 ドキュメント定義
├── db/
│   ├── client.ts     # Drizzle クライアント（D1 バインディング）
│   └── schema.ts     # テーブル定義
├── lib/
│   └── query.ts      # 検索・ページネーション用ヘルパー
└── routes/           # リソース別ルーター
    ├── companies.ts
    ├── lines.ts
    └── stations.ts
scripts/
└── seed.ts           # CSV → D1 洗い替えスクリプト
```

## ライセンス / データの取り扱い

- 本リポジトリの**ソースコード**は MIT License です（`LICENSE` を参照）。
- **駅データ本体**は本リポジトリに含まれず、[駅データ.jp](https://ekidata.jp/) から提供されるものです。データの利用にあたっては、駅データ.jp の[利用規約](https://ekidata.jp/agreement.php)に従ってください。

## 謝辞

鉄道データを提供してくださっている [駅データ.jp](https://ekidata.jp/) に感謝します。
