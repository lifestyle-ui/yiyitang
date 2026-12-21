import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_SECONDS, createSession, getPasswordHash, verifyPassword } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const password = body?.password;

  let hash: string | null;
  try {
    hash = await getPasswordHash();
  } catch {
    return NextResponse.json({ error: "資料庫連線失敗" }, { status: 503 });
  }
  if (!hash) {
    return NextResponse.json({ error: "系統尚未設定密碼" }, { status: 503 });
  }
  if (typeof password !== "string" || password.length > 200 || !(await verifyPassword(password, hash))) {
    return NextResponse.json({ error: "密碼錯誤" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, createSession(hash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_SECONDS,
    path: "/",
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
