import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { invalidJson, isOneOf, optionalDate, readJsonObject } from "@/lib/http";

const NOTICE_TYPES = ["GENERAL", "ROOM_SWAP", "CLASS_CANCELLED", "CLASS_RESCHEDULED", "EXAM_SCHEDULE", "HOSTEL_HYGIENE"] as const;
const URGENCIES = ["NORMAL", "URGENT"] as const;

type RouteContext = { params: Promise<{ noticeId: string }> };

async function canReadNotice(actor: NonNullable<Awaited<ReturnType<typeof sessionUser>>>, notice: { id: string; senderId: string; unitId: string | null }) {
  if (["SUPER_ADMIN", "PRINCIPAL"].includes(actor.role) || notice.senderId === actor.id) return true;
  if (actor.role === "HOD" && actor.unitId && actor.unitId === notice.unitId) return true;
  const receipt = await db.noticeReceipt.findUnique({ where: { noticeId_userId: { noticeId: notice.id, userId: actor.id } }, select: { id: true } });
  return Boolean(receipt);
}

function validateFields(input: Record<string, unknown>, partial: boolean) {
  const data: Record<string, unknown> = {};
  if (!partial && (typeof input.title !== "string" || typeof input.body !== "string")) {
    return { error: "PUT requires both title and body." };
  }
  if (Object.hasOwn(input, "title")) {
    if (typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 180) return { error: "Title is required and must be 180 characters or fewer." };
    data.title = input.title.trim();
  }
  if (Object.hasOwn(input, "body")) {
    if (typeof input.body !== "string" || !input.body.trim() || input.body.trim().length > 10000) return { error: "Message is required and must be 10,000 characters or fewer." };
    data.body = input.body.trim();
  }
  if (Object.hasOwn(input, "type")) {
    if (!isOneOf(input.type, NOTICE_TYPES)) return { error: "Choose a valid notice type." };
    data.type = input.type;
  }
  if (Object.hasOwn(input, "urgency")) {
    if (!isOneOf(input.urgency, URGENCIES)) return { error: "Choose NORMAL or URGENT urgency." };
    data.urgency = input.urgency;
  }
  for (const [field, max] of [["originalRoom", 80], ["newRoom", 80]] as const) {
    if (Object.hasOwn(input, field)) {
      const value = input[field];
      if (value !== null && (typeof value !== "string" || value.trim().length > max)) return { error: `${field} must be at most ${max} characters.` };
      data[field] = typeof value === "string" ? (value.trim() || null) : null;
    }
  }
  for (const field of ["originalTime", "newTime", "classDate"] as const) {
    if (Object.hasOwn(input, field)) {
      const date = optionalDate(input[field]);
      if (date === undefined) return { error: `${field} must be a valid date/time or null.` };
      data[field] = date;
    }
  }
  if (!Object.keys(data).length) return { error: "Provide at least one supported field to update." };
  return { data };
}

export async function GET(_request: Request, { params }: RouteContext) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { noticeId } = await params;
  const notice = await db.notice.findUnique({ where: { id: noticeId }, include: { sender: { select: { id: true, fullName: true, role: true } }, cohort: true } });
  if (!notice || !(await canReadNotice(actor, notice))) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  return NextResponse.json({ notice });
}

export async function PUT(request: Request, { params }: RouteContext) {
  return updateNotice(request, params, false);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  return updateNotice(request, params, true);
}

async function updateNotice(request: Request, params: Promise<{ noticeId: string }>, partial: boolean) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { noticeId } = await params;
  const existing = await db.notice.findUnique({ where: { id: noticeId }, select: { id: true, senderId: true } });
  if (!existing) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  if (actor.role !== "SUPER_ADMIN" && actor.id !== existing.senderId) return NextResponse.json({ error: "Only the notice author or Super Admin can edit this notice." }, { status: 403 });
  const input = await readJsonObject(request);
  if (!input) return invalidJson();
  const result = validateFields(input, partial);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  const notice = await db.notice.update({ where: { id: noticeId }, data: result.data as any, include: { sender: { select: { id: true, fullName: true, role: true } }, cohort: true } });
  return NextResponse.json({ notice });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { noticeId } = await params;
  const notice = await db.notice.findUnique({ where: { id: noticeId }, select: { id: true, senderId: true } });
  if (!notice) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  if (actor.role !== "SUPER_ADMIN" && actor.id !== notice.senderId) return NextResponse.json({ error: "Only the notice author or Super Admin can delete this notice." }, { status: 403 });
  await db.notice.delete({ where: { id: noticeId } });
  return new NextResponse(null, { status: 204 });
}
