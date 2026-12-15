/**
 * Remote adapter for Powerful Language Engine.
 * The engine itself remains independent from HTTP.
 */

const http = require("http");
const { respond, VERSION } = require("./engine");

const PORT = Number(process.env.PORT || 8080);

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  });
  res.end(payload);
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  if (req.method === "GET" && req.url === "/health") {
    return sendJson(res, 200, {
      ok: true,
      engine: "powerful-language-engine",
      version: VERSION
    });
  }

  if (req.method !== "POST" || req.url !== "/v1/chat") {
    return sendJson(res, 404, {
      protocol: 1,
      ok: false,
      error: { code: "NOT_FOUND", message: "مسیر پیدا نشد." }
    });
  }

  let raw = "";
  req.setEncoding("utf8");

  req.on("data", (chunk) => {
    raw += chunk;
    if (raw.length > 1024 * 1024) {
      req.destroy();
    }
  });

  req.on("end", () => {
    try {
      const request = JSON.parse(raw || "{}");
      sendJson(res, 200, respond(request));
    } catch {
      sendJson(res, 400, {
        protocol: 1,
        ok: false,
        error: { code: "INVALID_JSON", message: "JSON نامعتبر است." }
      });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Powerful Language Engine remote adapter listening on :${PORT}`);
});
