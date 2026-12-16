// Super Robot DOOM · offline: the local server and the app window.
// Serves the runtime (runtime/), the creator's world tree (game/), the creator's art (assets/cdn) and the
// stand-ins for Spawn library assets (assets/standins) from 127.0.0.1 only, keeps the pilot's save on disk,
// and opens the game in an Edge app window. Nothing here reaches the network.
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, appendFileSync, statSync, copyFileSync, rmSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { homedir } from "node:os";
import { spawn } from "node:child_process";
import { Database } from "bun:sqlite";
import { files as EMBEDDED } from "./embedded.js";

const ARGS = new Set(process.argv.slice(2));
const NO_WINDOW = ARGS.has("--no-window");
const PORT = Number(process.env.SRD_PORT || 47615);
const ROOT = join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const DATA = join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "SuperRobotDoomOffline");
mkdirSync(DATA, { recursive: true });
const SAVE = join(DATA, "save.json");
// the exe has no console window: what it would have printed goes to a small log beside the save
const LOG = join(DATA, "app.log");
function log(...a) {
  const line = `${new Date().toISOString()} ${a.join(" ")}\n`;
  try { if (existsSync(LOG) && statSync(LOG).size > 512 * 1024) rmSync(LOG); appendFileSync(LOG, line); } catch {}
  console.log(...a);
}
process.on("uncaughtException", (e) => log("error:", e?.stack || e));
process.on("unhandledRejection", (e) => log("error:", e?.stack || e));
// the world's records tables (scripts/db.js), kept on this machine: the boards show this pilot's own runs
let DB = null;
const records = () => (DB ??= new Database(join(DATA, "records.sqlite"), { create: true }));

// a file by its path in the project: the embedded copy in the exe, else the disk while developing
async function projectFile(rel) {
  rel = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  if (rel.includes("..")) return null;
  const emb = EMBEDDED[rel];
  if (emb) return Bun.file(emb);
  if (Object.keys(EMBEDDED).length) return null;
  const f = Bun.file(join(ROOT, rel));
  return (await f.exists()) ? f : null;
}

const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html; charset=utf-8", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".glb": "model/gltf-binary", ".ttf": "font/ttf", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const typeOf = (p) => TYPES[extname(p).toLowerCase()] || "application/octet-stream";

// the creator's art by its CDN name
let MANIFEST = null;
async function manifest() {
  if (MANIFEST) return MANIFEST;
  const f = await projectFile("assets/cdn/manifest.json");
  MANIFEST = f ? await f.json() : {};
  return MANIFEST;
}
let STANDINS = null;
async function standins() {
  if (STANDINS) return STANDINS;
  const f = await projectFile("assets/standins/index.json");
  STANDINS = f ? await f.json() : {};
  return STANDINS;
}

const yamlCache = new Map();
async function treeModule(rel, asModule) {
  const f = await projectFile(rel);
  if (!f) return null;
  const ext = extname(rel).toLowerCase();
  if (ext === ".yml" || ext === ".yaml" || ext === ".scene") {
    let data = yamlCache.get(rel);
    if (data === undefined) {
      const text = await f.text();
      try { data = Bun.YAML.parse(text) ?? {}; } catch (e) { data = { __yamlError: String(e.message || e) }; }
      yamlCache.set(rel, data);
    }
    const json = JSON.stringify(data);
    return asModule
      ? new Response(`export default JSON.parse(${JSON.stringify(json)});`, { headers: { "Content-Type": "text/javascript", "Cache-Control": "no-cache" } })
      : new Response(json, { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" } });
  }
  if (ext === ".json" && asModule) {
    const text = await f.text();
    return new Response(`export default JSON.parse(${JSON.stringify(text)});`, { headers: { "Content-Type": "text/javascript", "Cache-Control": "no-cache" } });
  }
  return new Response(f, { headers: { "Content-Type": typeOf(rel), "Cache-Control": "no-cache" } });
}

async function cdn(name) {
  name = decodeURIComponent(name).replace(/^\/+/, "").replace(/^cdn\//, "");
  const m = await manifest();
  const hit = m[name];
  if (hit) {
    const f = await projectFile("assets/cdn/" + hit.file);
    if (f) return new Response(f, { headers: { "Content-Type": typeOf(hit.file), "Cache-Control": "max-age=31536000, immutable" } });
  }
  // a Spawn library name: its original or CC0 stand-in (assets/standins/index.json), else nothing
  const s = await standins();
  const alt = s[name] || s[name.split("?")[0]];
  if (alt) {
    const f = await projectFile("assets/standins/" + alt);
    if (f) return new Response(f, { headers: { "Content-Type": typeOf(alt), "Cache-Control": "max-age=3600" } });
  }
  return new Response("not bundled: " + name, { status: 404, headers: { "Content-Type": "text/plain" } });
}

// the world's shape for the runtime: its config, each place's config, cells and sim
function listDir(rel) {
  rel = rel.replace(/\/+$/, "") + "/";
  const keys = Object.keys(EMBEDDED);
  if (keys.length) return keys.filter((k) => k.startsWith(rel) && !k.slice(rel.length).includes("/")).map((k) => k.slice(rel.length));
  try { return readdirSync(join(ROOT, rel)); } catch { return []; }
}
function listDirs(rel) {
  rel = rel.replace(/\/+$/, "") + "/";
  const keys = Object.keys(EMBEDDED);
  if (keys.length) return [...new Set(keys.filter((k) => k.startsWith(rel)).map((k) => k.slice(rel.length).split("/")[0]).filter((x, i, a) => true))].filter((d) => keys.some((k) => k.startsWith(rel + d + "/")));
  try { return readdirSync(join(ROOT, rel), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return []; }
}
async function yamlOf(rel) { const f = await projectFile(rel); if (!f) return null; try { return Bun.YAML.parse(await f.text()) ?? {}; } catch (e) { return { __yamlError: String(e.message || e) }; } }
let WORLD = null;
async function world() {
  if (WORLD) return WORLD;
  const config = await yamlOf("game/world.config.yaml");
  const places = {};
  for (const name of listDirs("game/places")) {
    const base = `game/places/${name}`;
    const files = listDir(base);
    const cells = [...listDir(base + "/cells").filter((f) => f.endsWith(".scene")).map((f) => `places/${name}/cells/${f}`), ...files.filter((f) => f.endsWith(".scene")).map((f) => `places/${name}/${f}`)];
    places[name] = { config: (await yamlOf(base + "/config.yaml")) ?? {}, cells, sim: files.includes("sim.js") ? `places/${name}/sim.js` : null };
  }
  WORLD = { config, places, rootSim: listDir("game").includes("sim.js") ? "sim.js" : null };
  return WORLD;
}

let lastPing = Date.now();
const logLines = [];

function startServer(port = PORT) {
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(req) {
      const url = new URL(req.url);
      const p = decodeURIComponent(url.pathname);
      try {
        if (p === "/" || p === "/index.html") return new Response(await projectFile("runtime/index.html"), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
        if (p === "/api/world") return Response.json(await world(), { headers: { "Cache-Control": "no-cache" } });
        if (p === "/api/sql" && req.method === "POST") {
          const { q, params } = await req.json();
          try {
            const db = records();
            const rows = db.query(String(q)).all(...(Array.isArray(params) ? params : []));
            const ch = db.query("SELECT changes() AS c, last_insert_rowid() AS r").get();
            return Response.json({ rows, changes: ch?.c ?? 0, lastInsertRowid: ch?.r ?? 0 });
          } catch (e) { return Response.json({ error: String(e?.message || e) }, { status: 400 }); }
        }
        if (p === "/api/ping") { lastPing = Date.now(); return new Response("ok"); }
        if (p === "/api/pilot") { // optional: pilot.json beside the save names a Spawn account to play as
          let pilot = {};
          try {
            const j = JSON.parse(readFileSync(join(DATA, "pilot.json"), "utf8"));
            if (typeof j.userId === "string" && /^[\w-]{1,80}$/.test(j.userId)) pilot = {
              userId: j.userId,
              displayName: String(j.displayName || "Pilot").slice(0, 40),
              id: /^[a-z0-9-]{1,60}$/.test(j.id || "") ? j.id : "pilot-" + j.userId.slice(-12).toLowerCase().replace(/[^a-z0-9]/g, ""),
            };
          } catch {}
          return Response.json(pilot, { headers: { "Cache-Control": "no-store" } });
        }
        if (p === "/api/save") {
          if (req.method === "PUT" || req.method === "POST") {
            const text = await req.text();
            JSON.parse(text); // refuse anything that isn't a save
            writeFileSync(SAVE + ".tmp", text); renameSync(SAVE + ".tmp", SAVE);
            return Response.json({ ok: true });
          }
          if (req.method === "DELETE") { // a fresh start from the settings; the old save is kept as save.json.bak
            if (existsSync(SAVE)) { copyFileSync(SAVE, SAVE + ".bak"); rmSync(SAVE); }
            log("save reset (previous kept as save.json.bak)");
            return Response.json({ ok: true });
          }
          return new Response(existsSync(SAVE) ? readFileSync(SAVE, "utf8") : "null", { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
        }
        if (p === "/api/log" && req.method === "POST") {
          const line = (await req.text()).slice(0, 4000);
          logLines.push(line); if (logLines.length > 2000) logLines.shift();
          if (process.env.SRD_LOG) console.log("[page]", line);
          return new Response("ok");
        }
        if (p === "/api/logs") return new Response(logLines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
        if (p.startsWith("/cdn/")) return cdn(p.slice(5));
        if (p.startsWith("/runtime/builtin/") && !extname(p)) return treeModule(p.slice(1) + ".js", true);
        if (p.startsWith("/runtime/")) { const f = await projectFile(p.slice(1)); return f ? new Response(f, { headers: { "Content-Type": typeOf(p), "Cache-Control": "no-cache" } }) : new Response("missing", { status: 404 }); }
        if (p.startsWith("/three/")) {
          const rel = p.startsWith("/three/addons/") ? "node_modules/three/examples/jsm/" + p.slice(14) : "node_modules/three/build/" + p.slice(7);
          const f = await projectFile(rel);
          return f ? new Response(f, { headers: { "Content-Type": typeOf(rel), "Cache-Control": "max-age=86400" } }) : new Response("missing", { status: 404 });
        }
        if (p.startsWith("/rapier/")) {
          const f = await projectFile("node_modules/@dimforge/rapier3d-compat/" + p.slice(8));
          return f ? new Response(f, { headers: { "Content-Type": typeOf(p), "Cache-Control": "max-age=86400" } }) : new Response("missing", { status: 404 });
        }
        if (p.startsWith("/game/")) {
          const dest = req.headers.get("sec-fetch-dest") || "";
          const asModule = dest === "script" || dest === "worker" || url.searchParams.has("module");
          const r = await treeModule(p.slice(1), asModule);
          return r || new Response("missing " + p, { status: 404 });
        }
        return new Response("not found", { status: 404 });
      } catch (e) {
        return new Response(String((e && e.message) || e), { status: 500 });
      }
    },
  });
}

function edgePath() {
  return [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean)
    .map((d) => join(d, "Microsoft", "Edge", "Application", "msedge.exe")).find((f) => existsSync(f));
}

function openWindow(appUrl) {
  // Edge's app mode gives the game its own window; its own profile keeps the game's local storage apart from your browser.
  const profile = join(DATA, "edge-profile");
  const args = [`--app=${appUrl}`, `--user-data-dir=${profile}`, "--window-size=1440,900", "--no-first-run", "--no-default-browser-check", "--autoplay-policy=no-user-gesture-required", "--disable-features=msEdgeSidebarV2,msHubApps",
    // the game window resolves only this machine: nothing in it can reach the network, online or not
    "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
    // a minimised window keeps its keep-alive ping on time
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding"];
  const edge = edgePath();
  if (process.platform === "win32" && edge) spawn(edge, args, { detached: true, stdio: "ignore" }).unref();
  else if (process.platform === "win32") spawn("cmd", ["/c", "start", '""', appUrl], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  else console.log("open:", appUrl);
}

let server;
try { server = startServer(); }
catch (e) {
  // already running: open another window onto the same game (same port, same saves)
  const appUrl = `http://127.0.0.1:${PORT}/`;
  try { const r = await fetch(appUrl + "api/ping"); if (r.ok && (await r.text()) === "ok") { if (!NO_WINDOW) openWindow(appUrl); process.exit(0); } } catch {}
  // another program holds the port: take any free one (the save lives on disk, so it follows)
  log("port", PORT, "is taken by another program; using a free port");
  try { server = startServer(0); }
  catch (e2) { log("could not start:", String(e2.message || e2)); process.exit(1); }
}
const appUrl = `http://127.0.0.1:${server.port}/`;
log(`Super Robot DOOM (offline) on ${appUrl}  · saves: ${SAVE}`);
if (!NO_WINDOW) {
  openWindow(appUrl);
  // the window pings every few seconds; when it has been closed a while, the server goes too
  setInterval(() => { if (Date.now() - lastPing > 120_000) process.exit(0); }, 5_000);
}
