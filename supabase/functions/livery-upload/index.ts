// Receives a livery .zip from the site in small parts and stores it as a release of the Liveries repository.
// Secret: GITHUB_LIVERIES_TOKEN, a fine-grained token for that repository only, with "Contents: read and write".
// Deployed with JWT verification OFF: every request is authenticated below with the user's Supabase session.
//
// start  -> validates the form and creates a DRAFT release (title, tag and text filled in)
// part   -> stores one piece of the .zip in the draft
// finish -> puts the livery in the review queue and asks the repository's workflow to join the pieces
// review -> admin: approving publishes the release, refusing hides it again
import { createClient } from "npm:@supabase/supabase-js@2";

const REPO = "ErickLimaGalli/Liveries";
const PART = 8 * 1024 * 1024;
const MAX = 1024 * 1024 * 1024;
const PER_DAY = 10;
const STALE_HOURS = 24;
const ORIGINS = ["https://elgstudios.com", "https://www.elgstudios.com"];
const SIM: Record<string, string> = { msfs: "MSFS", fs2024: "FS2024", xplane11: "XP11", xplane12: "XP12", fsx: "FSX", p3d: "P3D" };

const env = (k: string) => Deno.env.get(k) ?? "";
const API = env("GITHUB_API_URL") || "https://api.github.com";
const UPLOADS = env("GITHUB_UPLOADS_URL") || "https://uploads.github.com";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

class Fail extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

// ---------- GitHub ----------
type Asset = { id: number; name: string; size: number; state: string; label: string | null };
type Release = { id: number; tag_name: string; html_url: string; draft: boolean };

async function gh(method: string, url: string, body?: unknown, ok: number[] = []): Promise<Response> {
  const raw = body instanceof Uint8Array;
  const r = await fetch(url.startsWith("http") ? url : `${API}/repos/${REPO}${url}`, {
    method,
    headers: {
      Authorization: "Bearer " + env("GITHUB_LIVERIES_TOKEN"),
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "elg-livery-upload",
      ...(body === undefined ? {} : { "Content-Type": raw ? "application/octet-stream" : "application/json" }),
    },
    body: body === undefined ? undefined : raw ? body as Uint8Array<ArrayBuffer> : JSON.stringify(body),
  });
  if (!r.ok && !ok.includes(r.status)) {
    console.error("github", method, url, r.status, (await r.text()).slice(0, 500));
    throw new Fail("github", 502);
  }
  return r;
}
async function assets(release: number): Promise<Asset[]> {
  const all: Asset[] = [];
  for (let page = 1; ; page++) {
    const list: Asset[] = await (await gh("GET", `/releases/${release}/assets?per_page=100&page=${page}`)).json();
    all.push(...list);
    if (list.length < 100) return all;
  }
}
const partName = (n: number) => "part-" + String(n).padStart(3, "0");

async function dropRelease(id: number) {
  const r = await gh("GET", `/releases/${id}`, undefined, [404]);
  if (r.status === 404) return;
  const rel: Release = await r.json();
  await gh("DELETE", `/releases/${id}`, undefined, [404]);
  // A draft that was never published has no tag yet.
  await gh("DELETE", `/git/refs/tags/${encodeURIComponent(rel.tag_name)}`, undefined, [404, 422]);
}
const join = (u: { release_id: number; file_name: string; size: number; parts: number }) =>
  gh("POST", "/dispatches", {
    event_type: "montar-livery",
    client_payload: { release_id: u.release_id, file: u.file_name, size: u.size, parts: u.parts },
  });

// ---------- text ----------
const ascii = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const slug = (s: string) => ascii(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "livery";
// Text typed by users goes to a public page: no HTML, links, images or @mentions.
const plain = (s: string) => s.replace(/[\\`*_{}\[\]<>()#!|~]/g, "\\$&").replace(/@/g, "@\u200b").replace(/:\/\//g, ":\u200b//");
function str(v: unknown, min: number, max: number, code: string): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < min || s.length > max) throw new Fail(code);
  return s;
}
const oneLine = (s: string) => s.replace(/\s+/g, " ");

function releaseText(m: Meta) {
  const title = m.title.startsWith("[") ? m.title : `[${SIM[m.sim]}] [${m.aircraft}] ${m.title}`;
  const cover = `${env("SUPABASE_URL")}/storage/v1/object/public/livery-images/${m.images[0]}`;
  const body = [
    `![](${cover})`,
    `**Simulador / Simulator:** ${SIM[m.sim]}  \n**Aeronave / Aircraft:** ${plain(m.aircraft)}  \n**Autor / Author:** ${plain(m.author)}`,
    ...(m.description ? [plain(m.description)] : []),
    "Enviada pelo site / Sent through [elgstudios.com](https://elgstudios.com/liveries.html)",
  ].join("\n\n");
  return { title, body };
}

// ---------- operations ----------
type Meta = { title: string; sim: string; aircraft: string; author: string; description: string | null; images: string[] };
type User = { id: string; admin: boolean };
type Row = { id: string; user_id: string; release_id: number | null; status: string };

async function cleanStale() {
  const old = new Date(Date.now() - STALE_HOURS * 3600e3).toISOString();
  const { data } = await db.from("livery_uploads").select("id,release_id,meta").eq("status", "uploading").lt("created_at", old).limit(3);
  for (const u of data ?? []) await dropUpload(u).catch((e) => console.error("clean", e));
}
async function dropUpload(u: { id: string; release_id: number; meta: Meta }) {
  await dropRelease(u.release_id);
  await db.storage.from("livery-images").remove(u.meta.images);
  await db.from("livery_uploads").delete().eq("id", u.id);
}

async function start(user: User, b: Record<string, unknown>) {
  const m: Meta = {
    title: oneLine(str(b.title, 3, 80, "title")),
    sim: str(b.sim, 1, 20, "sim"),
    aircraft: oneLine(str(b.aircraft, 2, 60, "aircraft")),
    author: oneLine(str(b.author, 1, 40, "author")),
    description: str(b.description ?? "", 0, 600, "description") || null,
    images: Array.isArray(b.images) ? b.images as string[] : [],
  };
  if (!Object.hasOwn(SIM, m.sim)) throw new Fail("sim");
  if (m.images.length < 1 || m.images.length > 4 || !m.images.every((p) => typeof p === "string" && p.startsWith(user.id + "/") && /^[\w-]+\/[\w.-]+$/.test(p)))
    throw new Fail("images");
  const name = str(b.file, 5, 300, "file");
  if (!/\.zip$/i.test(name)) throw new Fail("file");
  const size = Number(b.size);
  if (!Number.isSafeInteger(size) || size < 22) throw new Fail("file");
  if (size > MAX) throw new Fail("too_big");

  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const day = await db.from("livery_uploads").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if (day.error) throw day.error;
  if ((day.count ?? 0) >= PER_DAY) throw new Fail("daily_limit", 429);
  const pend = await db.from("liveries").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "pending");
  if (pend.error) throw pend.error;
  if ((pend.count ?? 0) >= 10) throw new Fail("pending_limit", 429);
  await cleanStale();

  const id = crypto.randomUUID();
  const base = slug(m.title);
  const pre = SIM[m.sim].toLowerCase();
  const tag = `${base.startsWith(pre) ? "" : pre + "-"}${base}-${id.slice(0, 8)}`;
  const file = (ascii(name).replace(/\.zip$/i, "").replace(/[^A-Za-z0-9_-]+/g, ".").replace(/^[.-]+|[.-]+$/g, "").slice(0, 80) || base) + ".zip";
  const t = releaseText(m);
  const rel: Release = await (await gh("POST", "/releases", { tag_name: tag, name: t.title, body: t.body, draft: true })).json();
  const parts = Math.ceil(size / PART);
  const ins = await db.from("livery_uploads").insert({ id, user_id: user.id, release_id: rel.id, tag, file_name: file, size, parts, meta: m });
  if (ins.error) { await dropRelease(rel.id); throw ins.error; }
  return { upload: id, part_size: PART, parts };
}

async function mine(user: User, id: unknown) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) throw new Fail("not_found", 404);
  const { data, error } = await db.from("livery_uploads").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Fail("not_found", 404);
  return data;
}

async function part(user: User, q: URLSearchParams, req: Request) {
  const u = await mine(user, q.get("upload"));
  const n = Number(q.get("n") ?? NaN);
  if (u.status !== "uploading" || !Number.isInteger(n) || n < 0 || n >= u.parts) throw new Fail("part");
  const want = n === u.parts - 1 ? u.size - PART * (u.parts - 1) : PART;
  if (Number(req.headers.get("content-length") ?? want) !== want) throw new Fail("part");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length !== want) throw new Fail("part");
  if (n === 0 && !(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4)) throw new Fail("not_zip");
  const url = `${UPLOADS}/repos/${REPO}/releases/${u.release_id}/assets?name=${partName(n)}`;
  let r = await gh("POST", url, bytes, [422]);
  if (r.status === 422) {
    // A retry after a cut connection: replace what the first try left behind.
    const old = (await assets(u.release_id)).find((a) => a.name === partName(n));
    if (old) await gh("DELETE", `/releases/assets/${old.id}`, undefined, [404]);
    r = await gh("POST", url, bytes);
  }
  await r.body?.cancel();
  return { ok: true };
}

async function finish(user: User, b: Record<string, unknown>) {
  const u = await mine(user, b.upload);
  if (u.status === "sent") return { ok: true };
  const have = new Map((await assets(u.release_id)).filter((a) => a.state === "uploaded").map((a) => [a.name, a.size]));
  const missing: number[] = [];
  for (let n = 0; n < u.parts; n++) {
    if (have.get(partName(n)) !== (n === u.parts - 1 ? u.size - PART * (u.parts - 1) : PART)) missing.push(n);
  }
  if (missing.length) throw new Fail("missing_parts", 409);
  // Claim it first, so that two "finish" calls cannot create two entries.
  const claim = await db.from("livery_uploads").update({ status: "sent" }).eq("id", u.id).eq("status", "uploading").select("id");
  if (claim.error) throw claim.error;
  if (!claim.data.length) return { ok: true };
  const row = await db.from("liveries").insert({
    ...u.meta, user_id: user.id, release_id: u.release_id,
    download_url: `https://github.com/${REPO}/releases/download/${u.tag}/${u.file_name}`,
  }).select("id").single();
  try {
    if (row.error) throw /too many pending/.test(row.error.message) ? new Fail("pending_limit", 429) : row.error;
    await join(u);
  } catch (e) {
    if (row.data) await db.from("liveries").delete().eq("id", row.data.id);
    await db.from("livery_uploads").update({ status: "uploading" }).eq("id", u.id);
    throw e;
  }
  return { ok: true };
}

async function cancel(user: User, b: Record<string, unknown>) {
  const u = await mine(user, b.upload);
  if (u.status !== "uploading") throw new Fail("not_found", 404);
  await dropUpload(u);
  return { ok: true };
}

async function livery(id: unknown): Promise<Row & { release_id: number }> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) throw new Fail("not_found", 404);
  const { data, error } = await db.from("liveries").select("id,user_id,release_id,status").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data?.release_id) throw new Fail("not_found", 404);
  return data;
}

async function remove(user: User, b: Record<string, unknown>) {
  const l = await livery(b.id);
  if (l.user_id !== user.id && !user.admin) throw new Fail("not_found", 404);
  await dropRelease(l.release_id);
  const d = await db.from("liveries").delete().eq("id", l.id);
  if (d.error) throw d.error;
  return { ok: true };
}

function admin(user: User) { if (!user.admin) throw new Fail("forbidden", 403); }

async function fileState(l: { release_id: number }) {
  const r = await gh("GET", `/releases/${l.release_id}`, undefined, [404]);
  if (r.status === 404) return { state: "gone" };
  const rel: Release = await r.json();
  const list = await assets(l.release_id);
  const zip = list.find((a) => a.name.endsWith(".zip") && a.state === "uploaded");
  const bad = list.find((a) => a.name === "ERROR.txt");
  if (bad) return { state: "failed", reason: bad.label ?? "", url: rel.html_url };
  // The pieces are deleted last, so none left means that the .zip was checked.
  if (zip && !list.some((a) => a.name.startsWith("part-"))) return { state: "ready", size: zip.size, name: zip.name, url: rel.html_url };
  return { state: "joining", url: rel.html_url };
}

async function state(user: User, b: Record<string, unknown>) {
  admin(user);
  return await fileState(await livery(b.id));
}

async function rejoin(user: User, b: Record<string, unknown>) {
  admin(user);
  const l = await livery(b.id);
  const { data, error } = await db.from("livery_uploads").select("*").eq("release_id", l.release_id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Fail("not_found", 404);
  await join(data);
  return { ok: true };
}

async function review(user: User, b: Record<string, unknown>) {
  admin(user);
  const l = await livery(b.id);
  const ok = b.decision === "approved";
  if (!ok && b.decision !== "rejected") throw new Fail("decision");
  const note = ok ? null : str(b.note ?? "", 0, 300, "note") || null;
  if (ok && (await fileState(l)).state !== "ready") throw new Fail("not_ready", 409);
  await gh("PATCH", `/releases/${l.release_id}`, { draft: !ok }, ok ? [] : [404]);
  const u = await db.from("liveries").update({ status: b.decision, review_note: note, reviewed_at: new Date().toISOString() }).eq("id", l.id);
  if (u.error) throw u.error;
  return { ok: true };
}

const OPS: Record<string, (u: User, b: Record<string, unknown>) => Promise<unknown>> =
  { start, finish, cancel, delete: remove, state, rejoin, review };

async function auth(req: Request): Promise<User> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const u = data.user;
  if (!u || !u.email_confirmed_at || u.is_anonymous) throw new Fail("login", 401);
  const a = await db.from("site_admins").select("email");
  return { id: u.id, admin: !!a.data?.some((x) => x.email.toLowerCase() === (u.email ?? "").toLowerCase()) };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const extra = env("EXTRA_ORIGIN");
  const cors: Record<string, string> = {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) || (extra && origin === extra) ? origin : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const reply = (o: unknown, status = 200) => Response.json(o, { status, headers: cors });
  try {
    if (req.method !== "POST") throw new Fail("method", 405);
    const q = new URL(req.url).searchParams, op = q.get("op") ?? "";
    const user = await auth(req);
    if (!env("GITHUB_LIVERIES_TOKEN")) throw new Fail("not_configured", 503);
    if (op === "part") return reply(await part(user, q, req));
    if (!Object.hasOwn(OPS, op)) throw new Fail("op", 404);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") throw new Fail("body");
    return reply(await OPS[op](user, b));
  } catch (e) {
    if (e instanceof Fail) return reply({ error: e.code }, e.status);
    console.error(e);
    return reply({ error: "server" }, 500);
  }
});
