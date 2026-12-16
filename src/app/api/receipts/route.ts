import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { invalidJson, readJsonObject } from "@/lib/http";

export async function PATCH(request: Request) {
  const user = await sessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const noticeId = typeof body.noticeId === "string" ? body.noticeId : "";
  if (!/^[0-9a-f-]{36}$/i.test(noticeId)) return NextResponse.json({ error: "noticeId must be a valid UUID." }, { status: 400 });
  if (body.acknowledge !== undefined && typeof body.acknowledge !== "boolean") return NextResponse.json({ error: "acknowledge must be true or false." }, { status: 400 });

  const receipt = await db.noticeReceipt.findUnique({ where: { noticeId_userId: { noticeId, userId: user.id } } });
  if (!receipt) return NextResponse.json({ error: "Notice is not in your feed." }, { status: 404 });
  const now = new Date();
  await db.noticeReceipt.update({
    where: { id: receipt.id },
    data: body.acknowledge === true
      ? { seenAt: receipt.seenAt || now, acknowledgedAt: now }
      : { seenAt: receipt.seenAt || now },
  });
  return NextResponse.json({ ok: true });
}
