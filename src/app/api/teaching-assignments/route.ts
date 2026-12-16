import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { invalidJson, readJsonObject } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (actor.role !== "LECTURER") return NextResponse.json({ error: "Only lecturers can submit their teaching assignments." }, { status: 403 });
  if (!actor.unitId || !actor.unit?.active) return NextResponse.json({ error: "Your department is not active. Ask the Super Admin for help." }, { status: 403 });

  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const rawAssignments = Array.isArray(body.assignments) ? body.assignments : [];
  if (rawAssignments.length < 1 || rawAssignments.length > 20) {
    return NextResponse.json({ error: "Add between 1 and 20 class and lesson assignments." }, { status: 400 });
  }

  const pairs: { cohortId: string; moduleName: string }[] = [];
  for (const value of rawAssignments) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return NextResponse.json({ error: "Each row needs a class and lesson." }, { status: 400 });
    }
    const assignment = value as Record<string, unknown>;
    const cohortId = typeof assignment.cohortId === "string" ? assignment.cohortId : "";
    const moduleName = typeof assignment.moduleName === "string" ? assignment.moduleName.trim() : "";
    if (!UUID.test(cohortId) || !moduleName || moduleName.length > 100) {
      return NextResponse.json({ error: "Choose a class and enter a lesson name up to 100 characters for every row." }, { status: 400 });
    }
    pairs.push({ cohortId, moduleName });
  }

  const uniquePairs = new Set(pairs.map(pair => `${pair.cohortId}:${pair.moduleName.toLowerCase()}`));
  if (uniquePairs.size !== pairs.length) return NextResponse.json({ error: "Remove duplicate class and lesson pairs." }, { status: 400 });

  const existingCount = await db.teachingAssignment.count({ where: { lecturerId: actor.id } });
  if (existingCount) return NextResponse.json({ error: "Your teaching assignments have already been set." }, { status: 409 });

  const cohortIds = [...new Set(pairs.map(pair => pair.cohortId))];
  const cohorts = await db.cohort.findMany({
    where: { id: { in: cohortIds }, unitId: actor.unitId, active: true, unit: { type: "ACADEMIC", active: true } },
    select: { id: true },
  });
  if (cohorts.length !== cohortIds.length) {
    return NextResponse.json({ error: "Choose active classes from your assigned academic department." }, { status: 403 });
  }

  try {
    await db.$transaction(pairs.map(pair => db.teachingAssignment.create({
      data: {
        lecturer: { connect: { id: actor.id } },
        cohort: { connect: { id: pair.cohortId } },
        module: { connectOrCreate: { where: { name: pair.moduleName }, create: { name: pair.moduleName } } },
      },
    })));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "We could not save those assignments. Check for duplicate class and lesson pairs, then try again." }, { status: 409 });
  }
}
