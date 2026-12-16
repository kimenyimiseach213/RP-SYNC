import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import { sessionUser } from "@/lib/auth";
import { invalidJson, readJsonObject } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{64}$/i;
const tokenDigest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!TOKEN.test(token)) return NextResponse.json({ error: "This invite is invalid or has expired." }, { status: 404 });
  const invite = await db.invite.findUnique({ where: { tokenHash: tokenDigest(token) }, include: { user: { include: { assignments: { include: { cohort: true, module: true } } } } } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date() || invite.user.status !== "PENDING") {
    return NextResponse.json({ error: "This invite is invalid or has expired." }, { status: 404 });
  }
  return NextResponse.json({ fullName: invite.user.fullName, assignments: invite.user.assignments.map(assignment => `${assignment.cohort.name} · ${assignment.module.name}`) });
}

export async function POST(request: Request) {
  const actor = await sessionUser();
  if (!actor) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!["HOD", "SUPER_ADMIN"].includes(actor.role)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const assignments = Array.isArray(body.assignments) ? body.assignments : [];
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191 || assignments.length < 1 || assignments.length > 20) {
    return NextResponse.json({ error: "Enter a name, valid email, and between 1 and 20 assignments." }, { status: 400 });
  }
  const pairs: { cohortId: string; moduleName: string }[] = [];
  for (const item of assignments) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return NextResponse.json({ error: "Each assignment must include a class and module." }, { status: 400 });
    const cohortId = typeof item.cohortId === "string" ? item.cohortId : "";
    const moduleName = typeof item.moduleName === "string" ? item.moduleName.trim() : "";
    if (!UUID.test(cohortId) || !moduleName || moduleName.length > 100) return NextResponse.json({ error: "Each assignment needs a valid class and module name up to 100 characters." }, { status: 400 });
    pairs.push({ cohortId, moduleName });
  }
  const uniquePairs = new Set(pairs.map(pair => `${pair.cohortId}:${pair.moduleName.toLowerCase()}`));
  if (uniquePairs.size !== pairs.length) return NextResponse.json({ error: "Remove duplicate class/module assignments." }, { status: 400 });
  const cohorts = await db.cohort.findMany({ where: { id: { in: [...new Set(pairs.map(pair => pair.cohortId))] }, active: true, unit: { active: true, type: "ACADEMIC" } }, include: { unit: true } });
  if (cohorts.length !== new Set(pairs.map(pair => pair.cohortId)).size || cohorts.some(cohort => (actor.role === "HOD" && cohort.unitId !== actor.unitId))) {
    return NextResponse.json({ error: "Choose academic classes within your department." }, { status: 403 });
  }
  if (await db.user.findUnique({ where: { email } })) return NextResponse.json({ error: "An account already uses this email." }, { status: 409 });

  const token = randomBytes(32).toString("hex");
  let userId: string;
  try {
    const user = await db.user.create({
      data: {
        fullName, email, passwordHash: await hash(randomBytes(48).toString("hex"), 12), role: "LECTURER", status: "PENDING", unitId: actor.unitId,
        assignments: { create: pairs.map(pair => ({ cohort: { connect: { id: pair.cohortId } }, module: { connectOrCreate: { where: { name: pair.moduleName }, create: { name: pair.moduleName } } } })) },
        invites: { create: { tokenHash: tokenDigest(token), expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } },
      },
    });
    userId = user.id;
  } catch {
    return NextResponse.json({ error: "The invite could not be created. Check the email and assignment details." }, { status: 409 });
  }
  const link = `${process.env.APP_URL || new URL(request.url).origin}/join?token=${token}`;
  if (process.env.SMTP_HOST) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      });
      await transporter.sendMail({ from: process.env.SMTP_FROM || "RP Sync <no-reply@rp.ac.rw>", to: email, subject: "Join RP Sync", text: `Hello ${fullName},\n\nYou've been added to RP Sync. Activate your account here (link expires in 48 hours):\n${link}` });
    } catch {
      return NextResponse.json({ ok: true, userId, inviteUrl: link, localLink: true, emailSent: false, warning: "The invite was created, but the email could not be sent." }, { status: 201 });
    }
  }
  return NextResponse.json({ ok: true, userId, inviteUrl: link, localLink: process.env.NODE_ENV !== "production", emailSent: Boolean(process.env.SMTP_HOST) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const body = await readJsonObject(request);
  if (!body) return invalidJson();
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!TOKEN.test(token) || password.length < 12 || password.length > 200) return NextResponse.json({ error: "Use a valid invitation and a password between 12 and 200 characters." }, { status: 400 });
  const invite = await db.invite.findUnique({ where: { tokenHash: tokenDigest(token) } });
  if (!invite) return NextResponse.json({ error: "This invite is invalid or has expired." }, { status: 404 });
  const now = new Date();
  const user = await db.$transaction(async transaction => {
    const claimed = await transaction.invite.updateMany({ where: { id: invite.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (!claimed.count) return null;
    const account = await transaction.user.update({ where: { id: invite.userId, status: "PENDING" }, data: { passwordHash: await hash(password, 12), status: "ACTIVE", lastVisitedAt: now } });
    return account;
  });
  if (!user) return NextResponse.json({ error: "This invite is invalid, expired, or already used." }, { status: 404 });
  const { setSession } = await import("@/lib/auth");
  await setSession(user.id);
  return NextResponse.json({ ok: true });
}
