import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { issueBearerToken, setSession } from "@/lib/auth";
import { invalidJson, readJsonObject } from "@/lib/http";
import { checkLoginRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 200) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }
  const rateLimit = checkLoginRateLimit(request, email);
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } });
  }

  const user = await db.user.findUnique({ where: { email }, include: { class: true, unit: true } });
  let valid = false;
  if (user) {
    try { valid = await compare(password, user.passwordHash); }
    catch { valid = false; }
  }
  if (!user || user.status !== "ACTIVE" || !valid) {
    rateLimit.fail();
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }

  rateLimit.reset();
  const bearer = await issueBearerToken(user.id);
  await setSession(user.id);
  await db.user.update({ where: { id: user.id }, data: { lastVisitedAt: new Date() } });
  return NextResponse.json({ user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role, class: user.class?.name, unit: user.unit?.name }, ...bearer });
}
