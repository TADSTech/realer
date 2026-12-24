// Local server: the static files plus /api/check. `node --env-file=.env.local dev.js` or `bun dev.js`.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const api = require("./api/check.js");
const HEADERS = require("./vercel.json").headers[0].headers; // the same security headers as production

const FILES = { "/": "index.html", "/index.html": "index.html", "/latex.js": "latex.js", "/examples.js": "examples.js",
  "/app.js": "app.js", "/vault.js": "vault.js",
  "/about.html": "about.html", "/privacy.html": "privacy.html", "/ai-notice.html": "ai-notice.html", "/pages.css": "pages.css",
  ...Object.fromEntries(["EBGaramond-400.woff2", "EBGaramond-700.woff2", "OFL-eb-garamond.txt", "NothingYouCouldDo-Regular.ttf", "NothingYouCouldDo-OFL.txt"]
    .map((f) => [`/fonts/${f}`, `fonts/${f}`])) };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".woff2": "font/woff2", ".ttf": "font/ttf", ".txt": "text/plain" };

http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  for (const { key, value } of HEADERS) res.setHeader(key, value);
  if (url === "/api/check") {
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 4_000_000) req.destroy(); });
    req.on("end", () => {
      try { req.body = JSON.parse(body || "{}"); } catch { req.body = {}; }
      res.status = (s) => ((res.statusCode = s), res);
      res.json = (j) => res.setHeader("content-type", "application/json").end(JSON.stringify(j));
      api(req, res);
    });
    return;
  }
  const file = FILES[url]; // allowlist, so .env and the rest are never served
  if (!file) return res.writeHead(404).end("Not found");
  res.setHeader("content-type", `${TYPES[path.extname(file)]}; charset=utf-8`);
  res.end(fs.readFileSync(path.join(__dirname, file)));
}).listen(process.env.PORT || 3000, "localhost", function () {
  console.log(`http://localhost:${this.address().port}`);
});
