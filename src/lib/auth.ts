import { cookies, headers } from "next/headers";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
const COOKIE = "rps_session";
const BEARER_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;
const USER_INCLUDE = { unit: true, class: true, assignments: { include: { cohort: { include: { unit: true } }, module: true } } } as const;
function signingSecret() {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    if (!databaseUrl) throw new Error("DATABASE_URL must be configured in production to sign sessions.");
    return createHash("sha256").update(databaseUrl).digest("hex");
  }
  return "rp-sync-local-development";
}
function sign(id: string) { return createHmac("sha256", signingSecret()).update(id).digest("hex"); }
function digestBearerToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

export async function issueBearerToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + BEARER_TOKEN_TTL_MS);

  await db.apiToken.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.apiToken.create({ data: { userId, tokenHash: digestBearerToken(token), expiresAt } });

  return { accessToken: token, tokenType: "Bearer" as const, expiresAt: expiresAt.toISOString() };
}

export async function revokeBearerTokens(userId: string) {
  await db.apiToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function sessionUser() {
  const authorization = (await headers()).get("authorization");
  if (authorization !== null) {
    const match = /^Bearer\s+([A-Za-z0-9_-]{43})$/i.exec(authorization.trim());
    if (!match) return null;

    const apiToken = await db.apiToken.findUnique({
      where: { tokenHash: digestBearerToken(match[1]) },
      include: { user: { include: USER_INCLUDE } },
    });
    if (!apiToken || apiToken.revokedAt || apiToken.expiresAt <= new Date() || apiToken.user.status !== "ACTIVE") return null;
    return apiToken.user;
  }

  const value = (await cookies()).get(COOKIE)?.value; if (!value) return null;
  const [id, signature] = value.split("."); if (!id || !signature) return null;
  const expected = sign(id); if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const user = await db.user.findUnique({ where: { id }, include: USER_INCLUDE });
  return user?.status === "ACTIVE" ? user : null;
}
export async function setSession(id: string) { (await cookies()).set(COOKIE, `${id}.${sign(id)}`, {httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:60*60*24*14}); }
export async function clearSession() { (await cookies()).delete(COOKIE); }
