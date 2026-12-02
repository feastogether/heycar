import { flightBoard } from './flight-board.js';
import { operationalMedia } from './operational-media.js';

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://heycar.airvan.workers.dev",
  "Access-Control-Allow-Headers": "content-type, x-afide-session",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin"
};

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" }
});

const bytesToHex = (bytes) =>
  Array.from(new Uint8Array(bytes)).map((byte) => byte.toString(16).padStart(2, "0")).join("");

function inferContentType(name, type) {
  const explicitType = String(type || "").trim();
  if (explicitType && explicitType !== "application/octet-stream") return explicitType;
  const lowerName = String(name || "").toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".gif")) return "image/gif";
  return explicitType || "application/octet-stream";
}

function base64ToBytes(value) {
  const binary = atob(String(value || "").replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function parseRangeHeader(rangeHeader, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader || "").trim());
  if (!match) return null;
  const startRaw = match[1];
  const endRaw = match[2];
  if (!startRaw && !endRaw) return null;
  let start;
  let end;
  if (!startRaw) {
    const suffixLength = Number(endRaw);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(startRaw);
    end = endRaw ? Number(endRaw) : size - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
}

async function signPath(secret, path) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return bytesToHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(path)));
}

async function getSession(request, env) {
  const token = request.headers.get("x-afide-session") || "";
  if (!token) return null;
  const url = new URL("/rest/v1/app_sessions", env.SUPABASE_URL);
  url.searchParams.set("token", `eq.${token}`);
  url.searchParams.set("expires_at", `gt.${new Date().toISOString()}`);
  url.searchParams.set("select", "*");
  url.searchParams.set("limit", "1");
  const response = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
    }
  });
  if (!response.ok) throw new Error(`SESSION_LOOKUP_FAILED: ${await response.text()}`);
  return (await response.json())[0] || null;
}

function safePart(value, fallback, maxLength) {
  return String(value || fallback)
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

async function listAll(bucket, origin, signingSecret) {
  const files = [];
  let cursor;
  do {
    const page = await bucket.list({ limit: 1000, cursor, include: ["httpMetadata", "customMetadata"] });
    for (const item of page.objects) {
      if (item.key.startsWith('_flight-board/')) continue;
      const signature = await signPath(signingSecret, item.key);
      files.push({
        path: item.key,
        name: item.customMetadata?.originalName || item.key.split("/").pop()?.replace(/^[0-9a-f-]{36}-/, ""),
        folder: item.key.split("/")[0] || "general",
        dealer_name: item.customMetadata?.dealerName || "",
        plate_no: item.customMetadata?.plateNo || "",
        size: item.size,
        created_at: item.uploaded,
        content_type: item.httpMetadata?.contentType || "application/octet-stream",
        managed: item.key.startsWith('photos/vehicle-inspections/') || item.key.startsWith('photos/driver-operations/') || item.key.startsWith('photos/accident-files/'),
        url: `${origin}/files/${encodeURIComponent(item.key)}?sig=${signature}`
      });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return files.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

async function handleDownload(request, env, path) {
  const url = new URL(request.url);
  const signature = url.searchParams.get("sig") || "";
  if (!/^[a-f0-9]{64}$/.test(signature || '')) return json({ error: "INVALID_FILE_SIGNATURE" }, 403);
  const signingKey=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.FILE_SIGNING_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const valid=await crypto.subtle.verify('HMAC',signingKey,Uint8Array.from(signature.match(/../g),value=>parseInt(value,16)),new TextEncoder().encode(path));
  if (!valid) return json({ error: "INVALID_FILE_SIGNATURE" }, 403);
  const head = await env.ATTACHMENTS.head(path);
  if (!head) return json({ error: "FILE_NOT_FOUND" }, 404);
  const range = parseRangeHeader(request.headers.get("Range"), head.size);
  const object = await env.ATTACHMENTS.get(path, range ? { range: { offset: range.start, length: range.end - range.start + 1 } } : undefined);
  if (!object) return json({ error: "FILE_NOT_FOUND" }, 404);
  const originalName = object.customMetadata?.originalName || head.customMetadata?.originalName || "attachment";
  const headers = new Headers(corsHeaders);
  object.writeHttpMetadata(headers);
  if (!headers.get("Content-Type") || headers.get("Content-Type") === "application/octet-stream") {
    headers.set("Content-Type", inferContentType(originalName, headers.get("Content-Type")));
  }
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "private, max-age=300");
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Disposition", `${url.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(originalName)}`);
  if (request.method === "HEAD") {
    headers.set("Content-Length", String(range ? range.end - range.start + 1 : head.size));
    if (range) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${head.size}`);
    return new Response(null, { status: range ? 206 : 200, headers });
  }
  if (range) {
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${head.size}`);
    headers.set("Content-Length", String(range.end - range.start + 1));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(head.size));
  return new Response(object.body, { headers });
}

async function handleUpload(body, env, origin) {
  const bytes = base64ToBytes(body.base64);
  if (!bytes.length || bytes.length > 10 * 1024 * 1024) return json({ error: "INVALID_FILE_SIZE" }, 400);
  const name = safePart(body.name, "attachment", 180);
  const plate = safePart(body.plate_no, "general", 40);
  const folder = String(body.folder || plate || "general")
    .split("/")
    .map((part) => safePart(part, "general", 80))
    .filter(Boolean)
    .join("/") || "general";
  const path = `${folder}/${crypto.randomUUID()}-${name}`;
  await env.ATTACHMENTS.put(path, bytes, {
    httpMetadata: { contentType: inferContentType(name, body.type) },
    customMetadata: {
      originalName: name,
      dealerName: safePart(body.dealer_name, "", 80),
      plateNo: plate
    }
  });
  const signature = await signPath(env.FILE_SIGNING_SECRET, path);
  return json({ path, name, url: `${origin}/files/${encodeURIComponent(path)}?sig=${signature}` });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    try {
      const url = new URL(request.url);
      if (url.pathname === '/api/operational-media' || url.pathname === '/internal/operational-media') return await operationalMedia(request, env);
      if (url.pathname === '/api/flight-board') return await flightBoard(request, env);
      if ((request.method === "GET" || request.method === "HEAD") && url.pathname.startsWith("/files/")) {
        return await handleDownload(request, env, decodeURIComponent(url.pathname.slice(7)));
      }
      if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

      const session = await getSession(request, env);
      if (!session) return json({ error: "SESSION_EXPIRED" }, 401);
      const body = await request.json();

      if (body.action === "upload") {
        return await handleUpload(body, env, url.origin);
      }

      if (session.session_type !== "admin") return json({ error: "ACTION_NOT_ALLOWED" }, 403);

      if (body.action === "list") {
        const files = await listAll(env.ATTACHMENTS, url.origin, env.FILE_SIGNING_SECRET);
        return json({
          files,
          used_bytes: files.reduce((total, item) => total + item.size, 0),
          quota_bytes: Number(env.STORAGE_QUOTA_BYTES || 10 * 1024 * 1024 * 1024)
        });
      }

      if (body.action === "delete") {
        const paths = Array.isArray(body.paths) ? body.paths.map(String).filter(Boolean).slice(0, 100) : [];
        if (!paths.length) return json({ error: "NO_FILES_SELECTED" }, 400);
        if (paths.some(path => path.startsWith('_flight-board/') || path.startsWith('photos/vehicle-inspections/') || path.startsWith('photos/driver-operations/') || path.startsWith('photos/accident-files/'))) return json({ error: 'MANAGED_FILE' }, 403);
        await env.ATTACHMENTS.delete(paths);
        return json({ deleted: paths.length });
      }

      return json({ error: "ACTION_NOT_ALLOWED" }, 400);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  }
};
