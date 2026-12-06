// Tile Shuffle server: zero dependencies, needs Node 18+.  Run: node server.js
const http = require("http"), fs = require("fs"), path = require("path");
const WORDS = require("./words.js");
const PORT = process.env.PORT || 3000, NW = 7, LENS = [5, 6, 7, 7, 8, 9, 10], MAX_PLAYERS = 8;
const rooms = new Map();
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const scr = w => { let s; do { s = shuffle(w.split("")).join(""); } while (s === w); return s; };
const pub = r => ({ status: r.status, host: r.host, startIn: Math.max(0, r.startAt - Date.now()),
  players: [...r.players].map(([id, p]) => ({ id, name: p.name, solved: p.solved, finishedAt: p.finishedAt })) });
const push = r => { const d = "data: " + JSON.stringify(pub(r)) + "\n\n"; r.clients.forEach(res => res.write(d)); };
const clean = s => String(s || "").replace(/[<>]/g, "").trim().slice(0, 14) || "Player";
const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };

function handle(route, b, res) {
  const pid = String(b.pid || "").slice(0, 60);
  if (!pid) return send(res, 400, { error: "Missing player id." });
  if (route === "create") {
    let code; do { code = Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)]).join(""); } while (rooms.has(code));
    const words = LENS.map(l => { const o = rnd(WORDS.filter(w => w[0].length === l)); return { w: o[0], c: o[1], t: scr(o[0]) }; });
    const r = { words, status: "lobby", host: pid, startAt: 0, players: new Map(), clients: new Set(), created: Date.now() };
    r.players.set(pid, { name: clean(b.name), solved: 0, finishedAt: 0 }); rooms.set(code, r);
    return send(res, 200, { code });
  }
  const r = rooms.get(String(b.code || "").toUpperCase());
  if (!r) return send(res, 404, { error: "No room with that code." });
  const p = r.players.get(pid);
  if (route === "join") {
    if (p) return send(res, 200, { ok: true });
    if (r.status !== "lobby") return send(res, 400, { error: "That race already started." });
    if (r.players.size >= MAX_PLAYERS) return send(res, 400, { error: "Room is full." });
    r.players.set(pid, { name: clean(b.name), solved: 0, finishedAt: 0 }); push(r);
    return send(res, 200, { ok: true });
  }
  if (!p) return send(res, 403, { error: "You are not in this room." });
  if (route === "start") {
    if (r.host !== pid) return send(res, 403, { error: "Only the host can start." });
    if (r.status !== "lobby") return send(res, 400, { error: "Already started." });
    r.status = "racing"; r.startAt = Date.now() + 3500; push(r);
    return send(res, 200, { ok: true });
  }
  if (r.status !== "racing" || Date.now() < r.startAt) return send(res, 400, { error: "The race hasn’t started." });
  if (p.solved >= NW) return send(res, 400, { error: "You already finished." });
  const o = r.words[p.solved];
  if (route === "word") return send(res, 200, { n: p.solved, len: o.w.length, c: o.c, t: o.t }); // answer never sent
  if (route === "guess") {
    if (String(b.guess || "").toLowerCase() !== o.w) return send(res, 200, { ok: false });
    p.solved++; if (p.solved === NW) p.finishedAt = Date.now(); push(r);
    return send(res, 200, { ok: true, done: p.solved === NW });
  }
  send(res, 404, { error: "Unknown action." });
}

http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "GET" && u.pathname === "/api/events") {
    const r = rooms.get((u.searchParams.get("room") || "").toUpperCase());
    if (!r || !r.players.has(u.searchParams.get("pid"))) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    r.clients.add(res); res.write("data: " + JSON.stringify(pub(r)) + "\n\n");
    const ping = setInterval(() => res.write(": ping\n\n"), 25000);
    req.on("close", () => { clearInterval(ping); r.clients.delete(res); });
    return;
  }
  if (req.method === "POST" && u.pathname.startsWith("/api/")) {
    let data = ""; req.on("data", c => { data += c; if (data.length > 5000) req.destroy(); });
    req.on("end", () => { let b; try { b = JSON.parse(data || "{}"); } catch (e) { return send(res, 400, { error: "Bad request." }); } handle(u.pathname.slice(5), b, res); });
    return;
  }
  if (req.method === "GET" && (u.pathname === "/" || u.pathname === "/index.html")) {
    return fs.readFile(path.join(__dirname, "public", "index.html"), (e, d) => { if (e) { res.writeHead(500); return res.end(); } res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(d); });
  }
  res.writeHead(404); res.end("Not found");
}).listen(PORT, () => console.log("Tile Shuffle running on http://localhost:" + PORT));
setInterval(() => { const cut = Date.now() - 3 * 3600e3; rooms.forEach((r, k) => { if (r.created < cut) rooms.delete(k); }); }, 600e3);
