import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { invalidJson, isOneOf, readJsonObject } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function GET() {
  const [units, cohorts] = await Promise.all([
    db.unit.findMany({ where: { active: true }, include: { _count: { select: { users: true, cohorts: true, notices: true } } }, orderBy: { name: "asc" } }),
    db.cohort.findMany({ where: { active: true, unit: { type: "ACADEMIC", active: true } }, include: { unit: true, _count: { select: { students: true } } }, orderBy: [{ unit: { name: "asc" } }, { name: "asc" }] }),
  ]);
  return NextResponse.json({ units, cohorts });
}

export async function POST(request: Request) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (actor.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Only the Super Admin can edit college structure." }, { status: 403 });
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100) return NextResponse.json({ error: "Enter a name between 1 and 100 characters." }, { status: 400 });

  try {
    if (body.action === "unit") {
      const type = body.type === undefined ? "ACADEMIC" : body.type;
      const code = body.code === undefined || body.code === null ? "" : typeof body.code === "string" ? body.code.trim() : null;
      if (!isOneOf(type, ["ACADEMIC", "MANAGEMENT"] as const) || code === null || (code && code.length > 20)) {
        return NextResponse.json({ error: "Unit type must be ACADEMIC or MANAGEMENT; code must be 20 characters or fewer." }, { status: 400 });
      }
      const unit = await db.unit.create({ data: { name, code: code || null, type } });
      return NextResponse.json({ ok: true, unit }, { status: 201 });
    }
    if (body.action === "cohort") {
      const unitId = typeof body.unitId === "string" ? body.unitId : "";
      if (!UUID.test(unitId)) return NextResponse.json({ error: "Choose a valid academic department." }, { status: 400 });
      const unit = await db.unit.findUnique({ where: { id: unitId } });
      if (!unit || !unit.active || unit.type !== "ACADEMIC") return NextResponse.json({ error: "Choose an active academic department." }, { status: 400 });
      const cohort = await db.cohort.create({ data: { name, unitId: unit.id } });
      return NextResponse.json({ ok: true, cohort }, { status: 201 });
    }
    return NextResponse.json({ error: "Choose a valid structure action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "A unit or class with that name/code already exists." }, { status: 409 });
  }
}

export async function DELETE(request: Request) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (actor.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Only the Super Admin can edit college structure." }, { status: 403 });
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const id = typeof body.id === "string" ? body.id : "";
  if (!UUID.test(id) || !isOneOf(body.type, ["cohort", "unit"] as const)) return NextResponse.json({ error: "Supply a valid item ID and type." }, { status: 400 });
  try {
    if (body.type === "cohort") {
      const row = await db.cohort.findUnique({ where: { id }, include: { _count: { select: { students: true, assignments: true, notices: true } } } });
      if (!row) return NextResponse.json({ error: "Class not found." }, { status: 404 });
      if (row._count.students || row._count.assignments || row._count.notices) {
        await db.cohort.update({ where: { id }, data: { active: false } });
        return NextResponse.json({ ok: true, archived: true });
      }
      await db.cohort.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }
    const row = await db.unit.findUnique({ where: { id }, include: { _count: { select: { users: true, cohorts: true, notices: true } } } });
    if (!row) return NextResponse.json({ error: "Department not found." }, { status: 404 });
    if (row._count.users || row._count.cohorts || row._count.notices) {
      await db.$transaction(async transaction => {
        await transaction.cohort.updateMany({ where: { unitId: id }, data: { active: false } });
        await transaction.unit.update({ where: { id }, data: { active: false } });
      });
      return NextResponse.json({ ok: true, archived: true });
    }
    await db.unit.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete this item." }, { status: 409 });
  }
}
