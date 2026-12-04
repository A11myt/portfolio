// Minimal stand-in for the Upstash Redis REST API, for the Playwright tests.
// Implements only what the site uses (GET/SET/DEL/INCR/EXPIRE/PING, single
// commands and /pipeline) on an in-memory map. `@upstash/redis` asks for
// base64-encoded results via the `Upstash-Encoding` header, so string
// results are encoded the same way the real service does.
//
// Test-only control endpoints (not part of Upstash):
//   GET  /__health        -> 200 "ok"
//   GET  /__dump          -> the whole store as JSON
//   POST /__reset         -> empties the store
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_UPSTASH_PORT ?? 4311);
const TOKEN = process.env.FAKE_UPSTASH_TOKEN ?? "e2e-token";
const store = new Map();

function run([rawName, ...args]) {
  const name = String(rawName).toLowerCase();
  switch (name) {
    case "ping":
      return "PONG";
    case "get":
      return store.has(args[0]) ? store.get(args[0]) : null;
    case "set":
      store.set(args[0], String(args[1]));
      return "OK";
    case "del": {
      let removed = 0;
      for (const key of args) removed += store.delete(key) ? 1 : 0;
      return removed;
    }
    case "incr": {
      const next = Number(store.get(args[0]) ?? 0) + 1;
      store.set(args[0], String(next));
      return next;
    }
    case "expire":
    case "pexpire":
      // Expiry isn't simulated; tests never run long enough to need it.
      return store.has(args[0]) ? 1 : 0;
    default:
      throw new Error(`ERR fake-upstash: unsupported command '${name}'`);
  }
}

const encode = (value, base64) =>
  base64 && typeof value === "string" && value !== "OK"
    ? Buffer.from(value, "utf8").toString("base64")
    : value;

function execute(command, base64) {
  try {
    return { result: encode(run(command), base64) };
  } catch (err) {
    return { error: err.message };
  }
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    if (path === "/__health") return res.end("ok");
    if (path === "/__dump") return send(res, 200, Object.fromEntries(store));
    if (path === "/__reset") {
      store.clear();
      return send(res, 200, { ok: true });
    }

    if (req.headers.authorization !== `Bearer ${TOKEN}`) {
      return send(res, 401, { error: "Unauthorized" });
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(res, 400, { error: "ERR invalid JSON body" });
    }
    const base64 = String(req.headers["upstash-encoding"]).toLowerCase() === "base64";

    if (path === "/pipeline" || path === "/multi-exec") {
      return send(res, 200, body.map((cmd) => execute(cmd, base64)));
    }
    // Single command: either POST / with the command array as body, or the
    // path-style form POST /set/key with the value as body.
    const command =
      path === "/" ? body : [...path.split("/").filter(Boolean).map(decodeURIComponent), body];
    const out = execute(command, base64);
    return send(res, out.error ? 400 : 200, out);
  });
});

server.listen(PORT, () => console.log(`fake-upstash listening on ${PORT}`));
