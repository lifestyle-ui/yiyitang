import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { supabase } from "@/lib/supabase";

export const SESSION_COOKIE = "yyt_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

const CACHE_MS = 30_000;
let cached: { hash: string; at: number } | null = null;

// scripts/set-password.mjs writes "scrypt$<salt hex>$<key hex>" to a new file in
// a private bucket each time. Files are never overwritten, so a cached download
// cannot bring an old password back; the newest name wins.
// Returns null when no password has been set; throws when Supabase is unreachable.
export async function getPasswordHash(maxAgeMs = 0): Promise<string | null> {
  if (cached && Date.now() - cached.at < maxAgeMs) return cached.hash;
  const bucket = supabase.storage.from("system-settings");
  const { data: files, error } = await bucket.list("password", {
    limit: 1,
    sortBy: { column: "name", order: "desc" },
  });
  if (error) throw new Error(error.message);
  if (!files.length) {
    cached = null;
    return null;
  }
  const { data: file, error: fileError } = await bucket.download(`password/${files[0].name}`);
  if (fileError) throw new Error(fileError.message);
  const hash = (await file.text()).trim();
  cached = { hash, at: Date.now() };
  return hash;
}

function safeEqual(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "hex");
  if (expected.length !== 64) return false;
  const actual = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password, Buffer.from(salt, "hex"), 64, (err, out) => (err ? reject(err) : resolve(out))),
  );
  return safeEqual(actual, expected);
}

// Signing with the password hash means changing the password ends every session
function sign(expires: string, hash: string) {
  return createHmac("sha256", hash).update(`session:${expires}`).digest("hex");
}

export function createSession(hash: string) {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, hash)}`;
}

function matches(token: string, hash: string | null) {
  if (!hash) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature || !(Number(expires) > Date.now())) return false;
  return safeEqual(Buffer.from(signature), Buffer.from(sign(expires, hash)));
}

export async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    if (matches(token, await getPasswordHash(CACHE_MS))) return true;
    // The password may have just changed: recheck against a fresh copy
    return matches(token, await getPasswordHash(1_000));
  } catch {
    return false;
  }
}
