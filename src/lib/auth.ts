import { cookies } from "next/headers";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
const COOKIE = "rps_session";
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
export async function sessionUser() {
  const value = (await cookies()).get(COOKIE)?.value; if (!value) return null;
  const [id, signature] = value.split("."); if (!id || !signature) return null;
  const expected = sign(id); if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const user = await db.user.findUnique({where:{id},include:{unit:true,class:true,assignments:{include:{cohort:{include:{unit:true}},module:true}}}});
  return user?.status === "ACTIVE" ? user : null;
}
export async function setSession(id: string) { (await cookies()).set(COOKIE, `${id}.${sign(id)}`, {httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:60*60*24*14}); }
export async function clearSession() { (await cookies()).delete(COOKIE); }
