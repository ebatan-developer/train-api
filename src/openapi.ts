/**
 * train-api の OpenAPI 3.0 ドキュメント。
 * ルートは素の Hono で実装しているため、この仕様は手書きで同期する。
 * ルートを追加/変更したら paths / components を更新すること。
 */

const listWrapper = (itemRef: string) => ({
  type: "object",
  properties: {
    count: { type: "integer", description: "返却件数" },
    limit: { type: "integer" },
    offset: { type: "integer" },
    items: { type: "array", items: { $ref: itemRef } },
  },
  required: ["count", "items"],
});

const paginationParams = [
  {
    name: "limit",
    in: "query",
    description: "取得件数 (default 50, max 200)",
    schema: { type: "integer", minimum: 1, maximum: 200, default: 50 },
  },
  {
    name: "offset",
    in: "query",
    description: "取得開始位置 (default 0)",
    schema: { type: "integer", minimum: 0, default: 0 },
  },
];

const eStatusParam = {
  name: "e_status",
  in: "query",
  description: "運用状態 0:運用中 / 1:運用前 / 2:廃止",
  schema: { type: "integer", enum: [0, 1, 2] },
};

const nullableInt = { type: "integer", nullable: true };
const nullableStr = { type: "string", nullable: true };
const nullableNum = { type: "number", nullable: true };

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "train-api",
    version: "1.0.0",
    description:
      "駅データ.jp のマスターデータ(事業者・路線・駅・接続駅)を検索する API。",
  },
  tags: [
    { name: "companies", description: "事業者" },
    { name: "lines", description: "路線" },
    { name: "stations", description: "駅" },
  ],
  paths: {
    "/companies": {
      get: {
        tags: ["companies"],
        summary: "事業者検索",
        parameters: [
          {
            name: "q",
            in: "query",
            description: "事業者名(company_name)の部分一致",
            schema: { type: "string" },
          },
          {
            name: "company_type",
            in: "query",
            description: "事業者区分 0:その他 / 1:JR / 2:大手私鉄 / 3:準大手私鉄",
            schema: { type: "integer", enum: [0, 1, 2, 3] },
          },
          eStatusParam,
          ...paginationParams,
        ],
        responses: {
          "200": {
            description: "事業者一覧",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/Company"),
              },
            },
          },
        },
      },
    },
    "/companies/{companyCd}": {
      get: {
        tags: ["companies"],
        summary: "事業者詳細",
        parameters: [
          {
            name: "companyCd",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "事業者",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Company" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/companies/{companyCd}/lines": {
      get: {
        tags: ["companies"],
        summary: "事業者に属する路線一覧",
        parameters: [
          {
            name: "companyCd",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "路線一覧",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/Line"),
              },
            },
          },
        },
      },
    },
    "/lines": {
      get: {
        tags: ["lines"],
        summary: "路線検索",
        parameters: [
          {
            name: "q",
            in: "query",
            description: "路線名(line_name)の部分一致",
            schema: { type: "string" },
          },
          {
            name: "company_cd",
            in: "query",
            description: "事業者コードで絞り込み",
            schema: { type: "integer" },
          },
          {
            name: "line_type",
            in: "query",
            description:
              "路線区分 0:その他 / 1:新幹線 / 2:一般 / 3:地下鉄 / 4:市電・路面電車 / 5:モノレール・新交通",
            schema: { type: "integer", enum: [0, 1, 2, 3, 4, 5] },
          },
          eStatusParam,
          ...paginationParams,
        ],
        responses: {
          "200": {
            description: "路線一覧",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/Line"),
              },
            },
          },
        },
      },
    },
    "/lines/{lineCd}": {
      get: {
        tags: ["lines"],
        summary: "路線詳細",
        parameters: [
          {
            name: "lineCd",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "路線",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Line" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/lines/{lineCd}/stations": {
      get: {
        tags: ["lines"],
        summary: "路線に属する駅一覧(駅順)",
        parameters: [
          {
            name: "lineCd",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "駅一覧",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/Station"),
              },
            },
          },
        },
      },
    },
    "/stations": {
      get: {
        tags: ["stations"],
        summary: "駅検索",
        parameters: [
          {
            name: "q",
            in: "query",
            description: "駅名(station_name)の部分一致",
            schema: { type: "string" },
          },
          {
            name: "pref_cd",
            in: "query",
            description: "都道府県コード",
            schema: { type: "integer" },
          },
          {
            name: "line_cd",
            in: "query",
            description: "路線コード",
            schema: { type: "integer" },
          },
          eStatusParam,
          ...paginationParams,
        ],
        responses: {
          "200": {
            description: "駅一覧",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/Station"),
              },
            },
          },
        },
      },
    },
    "/stations/nearby": {
      get: {
        tags: ["stations"],
        summary: "緯度経度から近い駅を検索(距離順)",
        parameters: [
          {
            name: "lat",
            in: "query",
            required: true,
            description: "基準緯度(世界測地系)",
            schema: { type: "number" },
          },
          {
            name: "lon",
            in: "query",
            required: true,
            description: "基準経度(世界測地系)",
            schema: { type: "number" },
          },
          {
            name: "radius_km",
            in: "query",
            description: "検索半径km (default 3, max 50)",
            schema: { type: "number", default: 3, maximum: 50 },
          },
          {
            name: "limit",
            in: "query",
            description: "最大件数 (default 20, max 200)",
            schema: { type: "integer", default: 20, maximum: 200 },
          },
        ],
        responses: {
          "200": {
            description: "近隣駅一覧(distance_km 昇順)",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/StationNearby"),
              },
            },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
        },
      },
    },
    "/stations/groups/{stationGCd}": {
      get: {
        tags: ["stations"],
        summary: "同一駅グループ(乗換駅)の一覧",
        parameters: [
          {
            name: "stationGCd",
            in: "path",
            required: true,
            description: "駅グループコード(station_g_cd)",
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "同一グループの駅一覧",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/Station"),
              },
            },
          },
        },
      },
    },
    "/stations/{stationCd}": {
      get: {
        tags: ["stations"],
        summary: "駅詳細",
        parameters: [
          {
            name: "stationCd",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "駅",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Station" },
              },
            },
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/stations/{stationCd}/neighbors": {
      get: {
        tags: ["stations"],
        summary: "接続駅(隣接駅)一覧",
        parameters: [
          {
            name: "stationCd",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            description: "隣接駅一覧(via_line_cd = 接続が属する路線)",
            content: {
              "application/json": {
                schema: listWrapper("#/components/schemas/StationNeighbor"),
              },
            },
          },
        },
      },
    },
  },
  components: {
    responses: {
      NotFound: {
        description: "対象が存在しない",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      BadRequest: {
        description: "パラメータ不正",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
    },
    schemas: {
      Error: {
        type: "object",
        properties: { error: { type: "string" } },
        required: ["error"],
      },
      Company: {
        type: "object",
        properties: {
          companyCd: { type: "integer" },
          rrCd: nullableInt,
          companyName: nullableStr,
          companyNameK: nullableStr,
          companyNameH: nullableStr,
          companyNameR: nullableStr,
          companyUrl: nullableStr,
          companyType: nullableInt,
          eStatus: nullableInt,
          eSort: nullableInt,
        },
        required: ["companyCd"],
      },
      Line: {
        type: "object",
        properties: {
          lineCd: { type: "integer" },
          companyCd: nullableInt,
          lineName: nullableStr,
          lineNameK: nullableStr,
          lineNameH: nullableStr,
          lineColorC: nullableStr,
          lineColorT: nullableStr,
          lineType: nullableInt,
          lon: nullableNum,
          lat: nullableNum,
          zoom: nullableInt,
          eStatus: nullableInt,
          eSort: nullableInt,
        },
        required: ["lineCd"],
      },
      Station: {
        type: "object",
        properties: {
          stationCd: { type: "integer" },
          stationGCd: nullableInt,
          stationName: nullableStr,
          stationNameK: nullableStr,
          stationNameR: nullableStr,
          lineCd: nullableInt,
          prefCd: nullableInt,
          post: nullableStr,
          address: nullableStr,
          lon: nullableNum,
          lat: nullableNum,
          openYmd: nullableStr,
          closeYmd: nullableStr,
          eStatus: nullableInt,
          eSort: nullableInt,
        },
        required: ["stationCd"],
      },
      StationNearby: {
        allOf: [
          { $ref: "#/components/schemas/Station" },
          {
            type: "object",
            properties: {
              distance_km: {
                type: "number",
                description: "基準座標からの距離(km)",
              },
            },
            required: ["distance_km"],
          },
        ],
      },
      StationNeighbor: {
        allOf: [
          { $ref: "#/components/schemas/Station" },
          {
            type: "object",
            properties: {
              via_line_cd: {
                type: "integer",
                description: "この隣接関係が属する路線コード",
              },
            },
          },
        ],
      },
    },
  },
} as const;
