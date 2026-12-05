// Minimal stand-in for Resend's `POST /emails`, for the Playwright tests.
// Checks the bearer token and the fields the site sends, keeps every
// accepted mail in memory and answers like Resend (`{ id }`).
//
// Test-only control endpoints (not part of Resend):
//   GET  /__health          -> 200 "ok"
//   GET  /__sent            -> all accepted mails as a JSON array
//   POST /__reset           -> forgets sent mails and clears the failure switch
//   POST /__fail?status=500 -> every following /emails call answers that status
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_RESEND_PORT ?? 4312);
const API_KEY = process.env.FAKE_RESEND_API_KEY ?? "re_e2e";
let sent = [];
let failStatus = 0;

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname === "/__health") return res.end("ok");
    if (url.pathname === "/__sent") return send(res, 200, sent);
    if (url.pathname === "/__reset") {
      sent = [];
      failStatus = 0;
      return send(res, 200, { ok: true });
    }
    if (url.pathname === "/__fail") {
      failStatus = Number(url.searchParams.get("status") ?? 500);
      return send(res, 200, { ok: true });
    }

    if (url.pathname !== "/emails" || req.method !== "POST") {
      return send(res, 404, { name: "not_found", message: "Not found" });
    }
    if (req.headers.authorization !== `Bearer ${API_KEY}`) {
      return send(res, 401, { name: "missing_api_key", message: "Invalid API key" });
    }
    if (failStatus) {
      return send(res, failStatus, { name: "application_error", message: "Fake failure" });
    }
    let mail;
    try {
      mail = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(res, 422, { name: "validation_error", message: "Invalid JSON" });
    }
    for (const field of ["from", "to", "subject"]) {
      if (!mail[field]) {
        return send(res, 422, { name: "validation_error", message: `Missing \`${field}\`` });
      }
    }
    const id = `fake-${sent.length + 1}`;
    sent.push({ id, ...mail });
    return send(res, 200, { id });
  });
});

server.listen(PORT, () => console.log(`fake-resend listening on ${PORT}`));
