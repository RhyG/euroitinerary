import "./lib/loadEnv.js";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import path from "node:path";
import fs from "node:fs";
import api from "./routes/api.js";
import { autoImportFromDataDir } from "./lib/autoImport.js";

const app = new Hono();

app.use("*", async (c, next) => {
  await next();
  c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
});

app.route("/api", api);

const distDir = path.resolve("dist/client");
if (fs.existsSync(distDir)) {
  app.use(
    "/*",
    serveStatic({
      root: path.relative(process.cwd(), distDir),
      rewriteRequestPath: (p) => p,
    }),
  );
  app.get("*", async (c) => {
    const indexPath = path.join(distDir, "index.html");
    return c.html(fs.readFileSync(indexPath, "utf8"));
  });
}

const port = parseInt(process.env.PORT ?? "3000", 10);

autoImportFromDataDir().catch((err) => {
  console.error("Auto-import failed:", err);
});

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Eurosummer API on :${info.port}`);
});
