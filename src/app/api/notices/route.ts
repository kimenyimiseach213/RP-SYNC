import { NextResponse } from "next/server";
import type { AudienceType } from "@prisma/client";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { invalidJson, isOneOf, optionalDate, readJsonObject } from "@/lib/http";

const NOTICE_TYPES = ["GENERAL", "ROOM_SWAP", "CLASS_CANCELLED", "CLASS_RESCHEDULED", "EXAM_SCHEDULE", "HOSTEL_HYGIENE"] as const;
const URGENCIES = ["NORMAL", "URGENT"] as const;
const AUDIENCES = ["ALL_LECTURERS", "ALL_STUDENTS", "ENTIRE_COLLEGE", "DEPARTMENT_STUDENTS", "DEPARTMENT_LECTURERS", "DEPARTMENT_BOTH", "CLASS_MODULE"] as const;
const REQUEST_AUDIENCES = [...AUDIENCES, "DEPARTMENT_CLASS"] as const;

export async function GET() {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const where: any = {};
  if (actor.role === "STUDENT") {
    where.OR = [
      { audience: "ENTIRE_COLLEGE" }, { audience: "ALL_STUDENTS" },
      { audience: "DEPARTMENT_STUDENTS", unitId: actor.unitId },
      { audience: "DEPARTMENT_BOTH", unitId: actor.unitId },
      { audience: "CLASS_MODULE", cohortId: actor.classId },
    ];
  } else if (actor.role === "LECTURER") {
    where.OR = [
      { audience: "ENTIRE_COLLEGE" }, { audience: "ALL_LECTURERS" },
      { audience: "DEPARTMENT_LECTURERS", unitId: actor.unitId },
      { audience: "DEPARTMENT_BOTH", unitId: actor.unitId },
      { audience: "CLASS_MODULE", cohortId: { in: actor.assignments.map((assignment: { cohortId: string }) => assignment.cohortId) } },
    ];
  } else if (actor.role === "HOD") {
    where.OR = [{ senderId: actor.id }, { unitId: actor.unitId }, { audience: "ENTIRE_COLLEGE" }];
  }
  let notices = await db.notice.findMany({
    where, include: { sender: { select: { id: true, fullName: true, role: true } }, cohort: true,
      receipts: { where: { userId: actor.id }, select: { seenAt: true, acknowledgedAt: true } } },
    orderBy: { createdAt: "desc" }, take: 50,
  });
  if (actor.role === "STUDENT" || actor.role === "LECTURER") {
    await db.noticeReceipt.createMany({
      data: notices.filter(n => !n.receipts.length).map(n => ({ noticeId: n.id, userId: actor.id })), skipDuplicates: true,
    });
    await db.user.update({ where: { id: actor.id }, data: { lastVisitedAt: new Date() } });
    notices = await db.notice.findMany({
      where, include: { sender: { select: { id: true, fullName: true, role: true } }, cohort: true,
        receipts: { where: { userId: actor.id }, select: { seenAt: true, acknowledgedAt: true } } },
      orderBy: { createdAt: "desc" }, take: 50,
    });
  }
  const enriched = await Promise.all(notices.map(async n => ({
    ...n, stats: actor.role === "STUDENT" || actor.role === "LECTURER" ? undefined : {
      delivered: await db.noticeReceipt.count({ where: { noticeId: n.id } }),
      seen: await db.noticeReceipt.count({ where: { noticeId: n.id, seenAt: { not: null } } }),
    },
  })));
  return NextResponse.json({ notices: enriched });
}

export async function POST(req: Request) {
  const actor = await sessionUser();
  if (!actor || !["SUPER_ADMIN", "PRINCIPAL", "HOD", "MANAGEMENT_HEAD", "LECTURER"].includes(actor.role))
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const b = await readJsonObject(req);
  if (!b) return invalidJson();
  const title = typeof b.title === "string" ? b.title.trim() : "";
  const body = typeof b.body === "string" ? b.body.trim() : "";
  if (!title || title.length > 180 || !body || body.length > 10000) return NextResponse.json({ error: "A title (1–180 characters) and message (1–10,000 characters) are required." }, { status: 400 });
  const type = b.type === undefined ? "GENERAL" : b.type;
  const urgency = b.urgency === undefined ? "NORMAL" : b.urgency;
  if (!isOneOf(type, NOTICE_TYPES)) return NextResponse.json({ error: "Choose a valid notice type." }, { status: 400 });
  if (!isOneOf(urgency, URGENCIES)) return NextResponse.json({ error: "Choose NORMAL or URGENT urgency." }, { status: 400 });
  const parsedDates: Record<string, Date | null> = {};
  for (const field of ["originalTime", "newTime", "classDate"] as const) {
    const value = Object.hasOwn(b, field) ? optionalDate(b[field]) : null;
    if (value === undefined) return NextResponse.json({ error: "Notice dates must be valid date/time values or null." }, { status: 400 });
    parsedDates[field] = value;
  }
  for (const field of ["originalRoom", "newRoom"] as const) {
    const value = b[field];
    if (value !== undefined && value !== null && (typeof value !== "string" || value.trim().length > 80)) {
      return NextResponse.json({ error: `${field} must be at most 80 characters or null.` }, { status: 400 });
    }
  }
  if (!isOneOf(b.audience, REQUEST_AUDIENCES)) return NextResponse.json({ error: "Choose a valid notice audience." }, { status: 400 });
  let audience: AudienceType = b.audience === "DEPARTMENT_CLASS" ? "CLASS_MODULE" : b.audience as AudienceType;
  let cohortId: string | null = null, moduleId: string | null = null, unitId: string | null = actor.unitId;
  let recipients: any = {};
  if (actor.role === "LECTURER") {
    const a = actor.assignments.find((assignment: { cohortId: string; moduleId: string }) => assignment.cohortId === b.cohortId && assignment.moduleId === b.moduleId);
    if (!a || !a.cohort.active || !a.cohort.unit.active) return NextResponse.json({ error: "Choose an active assigned class/module pair." }, { status: 403 });
    audience = "CLASS_MODULE"; cohortId = a.cohortId; moduleId = a.moduleId; unitId = a.cohort.unitId;
    recipients = { classId: cohortId, role: "STUDENT", status: "ACTIVE" };
  } else if (actor.role === "HOD") {
    if (!actor.unit?.active) return NextResponse.json({ error: "Your department is archived. Ask the Super Admin for help." }, { status: 403 });
    if (!isOneOf(audience, ["DEPARTMENT_STUDENTS", "DEPARTMENT_LECTURERS", "DEPARTMENT_BOTH", "CLASS_MODULE"] as const))
      return NextResponse.json({ error: "Choose an audience within your department." }, { status: 403 });
    const requestedCohortId = typeof b.cohortId === "string" ? b.cohortId : "";
    const cohort = requestedCohortId ? await db.cohort.findUnique({ where: { id: requestedCohortId }, include: { unit: true } }) : null;
    if (audience === "CLASS_MODULE" && !cohort) return NextResponse.json({ error: "Choose a class for a class-specific notice." }, { status: 400 });
    if (cohort && (!cohort.active || !cohort.unit.active || cohort.unitId !== actor.unitId)) return NextResponse.json({ error: "Choose an active class in your department." }, { status: 403 });
    if (cohort) { audience = "CLASS_MODULE"; cohortId = cohort.id; }
    recipients = { unitId: actor.unitId, status: "ACTIVE", role: cohortId ? "STUDENT" : audience === "DEPARTMENT_LECTURERS" ? "LECTURER" : { in: ["STUDENT", "LECTURER"] }, ...(cohortId ? { classId: cohortId } : {}) };
  } else if (actor.role === "PRINCIPAL") {
    if (!["ALL_STUDENTS", "ALL_LECTURERS", "ENTIRE_COLLEGE"].includes(audience))
      return NextResponse.json({ error: "Choose an approved campus audience." }, { status: 403 });
    recipients = audience === "ALL_STUDENTS" ? { role: "STUDENT", status: "ACTIVE" } :
      audience === "ALL_LECTURERS" ? { role: { in: ["LECTURER", "HOD"] }, status: "ACTIVE" } :
      { role: { not: "SUPER_ADMIN" }, status: "ACTIVE" };
  } else if (actor.role === "MANAGEMENT_HEAD") {
    if (!["ALL_STUDENTS", "ALL_LECTURERS", "ENTIRE_COLLEGE"].includes(audience))
      return NextResponse.json({ error: "Choose an approved campus audience." }, { status: 403 });
    recipients = audience === "ALL_STUDENTS" ? { role: "STUDENT", status: "ACTIVE" } :
      audience === "ALL_LECTURERS" ? { role: { not: "STUDENT" }, status: "ACTIVE" } :
      { role: { not: "SUPER_ADMIN" }, status: "ACTIVE" };
  } else {
    audience = "ENTIRE_COLLEGE"; recipients = { role: { not: "SUPER_ADMIN" }, status: "ACTIVE" };
  }
  const targets = await db.user.findMany({ where: recipients, select: { id: true } });
  const notice = await db.notice.create({ data: {
    senderId: actor.id, title, body, audience, unitId, cohortId, moduleId,
    type, urgency,
    originalRoom: typeof b.originalRoom === "string" ? b.originalRoom.trim().slice(0, 80) || null : null,
    newRoom: typeof b.newRoom === "string" ? b.newRoom.trim().slice(0, 80) || null : null,
    originalTime: parsedDates.originalTime ?? null,
    newTime: parsedDates.newTime ?? null,
    classDate: parsedDates.classDate ?? null,
    receipts: { createMany: { data: targets.map(u => ({ userId: u.id })) } },
  } });
  return NextResponse.json({ ok: true, noticeId: notice.id, delivered: targets.length }, { status: 201 });
}
