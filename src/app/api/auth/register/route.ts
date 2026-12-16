import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { db } from "@/lib/db";
import { setSession } from "@/lib/auth";
import { invalidJson, readJsonObject } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const registrationNumber = typeof body.registrationNumber === "string" ? body.registrationNumber.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const unitId = typeof body.unitId === "string" ? body.unitId : "";
  const classId = typeof body.classId === "string" ? body.classId : "";
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191 ||
      !registrationNumber || registrationNumber.length > 50 || phone.length > 30 || password.length < 12 || password.length > 200 ||
      !UUID.test(unitId) || !UUID.test(classId)) {
    return NextResponse.json({ error: "Complete the required fields with valid email, class, and field lengths; password must be 12–200 characters." }, { status: 400 });
  }
  const cohort = await db.cohort.findUnique({ where: { id: classId }, include: { unit: true } });
  if (!cohort || !cohort.active || !cohort.unit.active || cohort.unit.type !== "ACADEMIC" || unitId !== cohort.unitId) {
    return NextResponse.json({ error: "Choose a valid class in the selected academic department." }, { status: 400 });
  }
  try {
    const user = await db.user.create({
      data: { fullName, email, registrationNumber, phone: phone || null, passwordHash: await hash(password, 12), role: "STUDENT", status: "ACTIVE", unitId: cohort.unitId, classId: cohort.id, lastVisitedAt: new Date() },
    });
    await setSession(user.id);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "That email or registration number is already registered." }, { status: 409 });
  }
}
