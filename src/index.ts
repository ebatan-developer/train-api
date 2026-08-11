import { Hono } from "hono";
import { swaggerUI } from "@hono/swagger-ui";
import companies from "./routes/companies";
import lines from "./routes/lines";
import stations from "./routes/stations";
import { openApiDocument } from "./openapi";

const app = new Hono();

// OpenAPI 仕様 (JSON) と Swagger UI
app.get("/openapi.json", (c) => c.json(openApiDocument));
app.get("/", swaggerUI({ url: "/openapi.json" }));

app.get("/", (c) =>
  c.json({
    name: "train-api",
    docs: "/",
    openapi: "/openapi.json",
    endpoints: [
      "GET /companies?q=&company_type=&e_status=&limit=&offset=",
      "GET /companies/:companyCd",
      "GET /companies/:companyCd/lines",
      "GET /lines?q=&company_cd=&line_type=&e_status=&limit=&offset=",
      "GET /lines/:lineCd",
      "GET /lines/:lineCd/stations",
      "GET /stations?q=&pref_cd=&line_cd=&e_status=&limit=&offset=",
      "GET /stations/nearby?lat=&lon=&radius_km=&limit=",
      "GET /stations/groups/:stationGCd",
      "GET /stations/:stationCd",
      "GET /stations/:stationCd/neighbors",
    ],
  }),
);

app.route("/companies", companies);
app.route("/lines", lines);
app.route("/stations", stations);

export default app;
