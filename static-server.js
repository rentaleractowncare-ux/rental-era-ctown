// Static preview server — serves the homepage + admin UI WITHOUT needing MongoDB.
// Mirrors the URL layout of server.js (/, /css/*, /js/*, /uploads/*, /admin.html)
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const PORT = process.env.PORT || 5700;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function resolveUrl(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0]);
  } catch (e) {
    decoded = urlPath;
  }
  if (decoded === "/") {
    return path.join(ROOT, "index.html");
  }
  if (decoded.startsWith("/css/")) {
    return path.join(ROOT, "css", decoded.slice("/css/".length));
  }
  if (decoded.startsWith("/js/")) {
    return path.join(ROOT, "js", decoded.slice("/js/".length));
  }
  if (decoded.startsWith("/uploads/")) {
    return path.join(ROOT, "uploads", decoded.slice("/uploads/".length));
  }
  if (decoded.startsWith("/admin")) {
    return path.join(ROOT, "public", "admin.html");
  }
  // Everything else from public/
  return path.join(ROOT, "public", decoded);
}

const server = http.createServer((req, res) => {
  const filePath = resolveUrl(req.url);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`Rental Era preview server running at http://127.0.0.1:${PORT}/`);
  console.log("STATIC_PREVIEW_READY");
});
