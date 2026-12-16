import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { readJsonObject, invalidJson, isOneOf } from "@/lib/http";

const ROLES = ["PRINCIPAL", "HOD", "LECTURER", "MANAGEMENT_HEAD"] as const;

export async function POST(request: Request) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (actor.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Only the Super Admin can create staff accounts." }, { status: 403 });
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  if (!isOneOf(body.role, ROLES)) return NextResponse.json({ error: "Choose a valid staff role." }, { status: 400 });
  const role = body.role;
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191 || password.length < 12 || password.length > 200) {
    return NextResponse.json({ error: "Enter a name, valid email, and password between 12 and 200 characters." }, { status: 400 });
  }
  const unitId = typeof body.unitId === "string" ? body.unitId : "";
  const unit = role === "PRINCIPAL" ? null : await db.unit.findUnique({ where: { id: unitId } });
  const needsAcademicUnit = role === "HOD" || role === "LECTURER";
  if (role !== "PRINCIPAL" && (!unit || !unit.active || (needsAcademicUnit && unit.type !== "ACADEMIC") || (role === "MANAGEMENT_HEAD" && unit.type !== "MANAGEMENT"))) {
    return NextResponse.json({ error: "Choose an academic department for an HOD or teacher, or a management unit for a management head." }, { status: 400 });
  }
  try {
    const user = await db.user.create({ data: { fullName, email, passwordHash: await hash(password, 12), role, status: "ACTIVE", unitId: unit?.id || null } });
    return NextResponse.json({ ok: true, user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "An account already uses that email." }, { status: 409 });
  }
}
