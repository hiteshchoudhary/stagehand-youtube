// Preview all five portals locally: http://localhost:5101 … 5105.
// (Browserbase's cloud browsers can't reach localhost; deploy to Vercel for real runs.)
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { PORTALS } from "./portals.data.mjs";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..", "portals");
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".pdf": "application/pdf", ".svg": "image/svg+xml", ".png": "image/png" };

PORTALS.forEach((portal, i) => {
  const dir = join(root, portal.id);
  const port = 5101 + i;
  createServer((req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = join(dir, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!file.startsWith(dir) || !existsSync(file)) {
      res.writeHead(404).end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  }).listen(port, () => console.log(`${portal.company.padEnd(20)} http://localhost:${port}`));
});
