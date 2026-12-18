import { NextResponse } from "next/server";
import { clearSession, revokeBearerTokens, sessionUser } from "@/lib/auth";

export async function POST() {
  const user = await sessionUser();
  if (user) await revokeBearerTokens(user.id);
  await clearSession();
  return NextResponse.json({ ok: true });
}
