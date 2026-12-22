// a small file server for the browser tests
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

http.createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const file = path.join(root, decodeURIComponent(pathname.endsWith("/") ? `${pathname}index.html` : pathname));

  // never leave the project folder
  if (!file.startsWith(root + path.sep)) {
    response.writeHead(403).end();
    return;
  }

  fs.readFile(file, (error, content) => {
    if (error) {
      response.writeHead(404).end();
      return;
    }

    response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }).end(content);
  });
}).listen(5739, "127.0.0.1");
