import { PrismaClient, Role } from "@prisma/client";
import { hash } from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const passwordHash = await hash("Password123!", 12);
  const units = [
    ["10000000-0000-4000-8000-000000000001", "IT", "IT", "ACADEMIC"],
    ["10000000-0000-4000-8000-000000000002", "FTV", "FTV", "ACADEMIC"],
    ["10000000-0000-4000-8000-000000000003", "GDA", "GDA", "ACADEMIC"],
    ["10000000-0000-4000-8000-000000000004", "Airline Systems", "AIR", "ACADEMIC"],
    ["10000000-0000-4000-8000-000000000005", "Hostels", "HOST", "MANAGEMENT"],
    ["10000000-0000-4000-8000-000000000006", "Hygiene & Sanitation", "HYG", "MANAGEMENT"],
  ] as const;
  for (const [id, name, code, type] of units) {
    await db.unit.upsert({ where: { id }, create: { id, name, code, type }, update: { name, code, type, active: true } });
  }

  const cohorts = [
    ["20000000-0000-4000-8000-000000000001", "Year 1 IT", "10000000-0000-4000-8000-000000000001"],
    ["20000000-0000-4000-8000-000000000002", "Year 2 GDA", "10000000-0000-4000-8000-000000000003"],
    ["20000000-0000-4000-8000-000000000003", "Year 2 FTV", "10000000-0000-4000-8000-000000000002"],
    ["20000000-0000-4000-8000-000000000004", "Level 6 Airline Systems", "10000000-0000-4000-8000-000000000004"],
  ] as const;
  for (const [id, name, unitId] of cohorts) {
    await db.cohort.upsert({ where: { id }, create: { id, name, unitId }, update: { name, unitId, active: true } });
  }

  const modules = [
    ["30000000-0000-4000-8000-000000000001", "English"],
    ["30000000-0000-4000-8000-000000000002", "Français"],
    ["30000000-0000-4000-8000-000000000003", "Mathematics"],
    ["30000000-0000-4000-8000-000000000004", "Academic Communication"],
  ] as const;
  for (const [id, name] of modules) {
    await db.module.upsert({ where: { id }, create: { id, name }, update: { name } });
  }

  const users = [
    ["40000000-0000-4000-8000-000000000001", "ICT Administrator", "admin@rp.ac.rw", "SUPER_ADMIN", null, null],
    ["40000000-0000-4000-8000-000000000002", "Marie Claire Uwamahoro", "principal@rp.ac.rw", "PRINCIPAL", null, null],
    ["40000000-0000-4000-8000-000000000003", "Eric Nshimiyimana", "hod.it@rp.ac.rw", "HOD", "10000000-0000-4000-8000-000000000001", null],
    ["40000000-0000-4000-8000-000000000004", "Alice Mukamana", "hod.ftv@rp.ac.rw", "HOD", "10000000-0000-4000-8000-000000000002", null],
    ["40000000-0000-4000-8000-000000000005", "Patrick Habimana", "hostels@rp.ac.rw", "MANAGEMENT_HEAD", "10000000-0000-4000-8000-000000000005", null],
    ["40000000-0000-4000-8000-000000000006", "Jean Claude Niyonzima", "lecturer@rp.ac.rw", "LECTURER", "10000000-0000-4000-8000-000000000001", null],
    ["40000000-0000-4000-8000-000000000007", "Aline Uwase", "student.it@rp.ac.rw", "STUDENT", "10000000-0000-4000-8000-000000000001", "20000000-0000-4000-8000-000000000001"],
    ["40000000-0000-4000-8000-000000000008", "Clarisse Ingabire", "student.gda@rp.ac.rw", "STUDENT", "10000000-0000-4000-8000-000000000003", "20000000-0000-4000-8000-000000000002"],
    ["40000000-0000-4000-8000-000000000009", "Emmanuel Nkurunziza", "student.ftv@rp.ac.rw", "STUDENT", "10000000-0000-4000-8000-000000000002", "20000000-0000-4000-8000-000000000003"],
  ] as const;
  for (const [id, fullName, email, role, unitId, classId] of users) {
    const userData = { fullName, email, passwordHash, role: role as Role, status: "ACTIVE" as const, unitId, classId };
    await db.user.upsert({ where: { email }, create: { id, ...userData }, update: userData });
  }

  const lecturerId = "40000000-0000-4000-8000-000000000006";
  const assignments = [
    ["50000000-0000-4000-8000-000000000001", "20000000-0000-4000-8000-000000000001", "30000000-0000-4000-8000-000000000001"],
    ["50000000-0000-4000-8000-000000000002", "20000000-0000-4000-8000-000000000002", "30000000-0000-4000-8000-000000000002"],
    ["50000000-0000-4000-8000-000000000003", "20000000-0000-4000-8000-000000000003", "30000000-0000-4000-8000-000000000003"],
  ] as const;
  for (const [id, cohortId, moduleId] of assignments) {
    await db.teachingAssignment.upsert({
      where: { lecturerId_cohortId_moduleId: { lecturerId, cohortId, moduleId } },
      create: { id, lecturerId, cohortId, moduleId }, update: {},
    });
  }

  const now = Date.now();
  const notices = [
    { id: "60000000-0000-4000-8000-000000000001", senderId: lecturerId, title: "English lecture moved to Room B12", body: "Today's English class will take place in Room B12. The time stays the same.", type: "ROOM_SWAP" as const, urgency: "URGENT" as const, audience: "CLASS_MODULE" as const, cohortId: cohorts[0][0], moduleId: modules[0][0], unitId: units[0][0], originalRoom: "A12", newRoom: "B12", createdAt: new Date(now - 24 * 60_000) },
    { id: "60000000-0000-4000-8000-000000000002", senderId: users[1][0], title: "Welcome to the new semester", body: "We’re looking forward to a focused and successful semester. Check RP Sync for official class and campus updates.", type: "GENERAL" as const, urgency: "NORMAL" as const, audience: "ALL_STUDENTS" as const, createdAt: new Date(now - 3 * 60 * 60_000) },
    { id: "60000000-0000-4000-8000-000000000003", senderId: users[4][0], title: "Water maintenance · Block C", body: "Water service in Block C will pause from 14:00 to 15:30 today during routine maintenance.", type: "HOSTEL_HYGIENE" as const, urgency: "NORMAL" as const, audience: "ALL_STUDENTS" as const, createdAt: new Date(now - 6 * 60 * 60_000) },
  ];
  for (const notice of notices) {
    await db.notice.upsert({ where: { id: notice.id }, create: notice, update: { title: notice.title, body: notice.body, moduleId: "moduleId" in notice ? notice.moduleId : null } });
  }

  const receipts = [
    ["70000000-0000-4000-8000-000000000001", notices[0].id, users[6][0], 24, 11, 10],
    ["70000000-0000-4000-8000-000000000002", notices[1].id, users[6][0], 180, 120, null],
    ["70000000-0000-4000-8000-000000000003", notices[1].id, users[7][0], 180, 120, null],
    ["70000000-0000-4000-8000-000000000004", notices[1].id, users[8][0], 180, null, null],
    ["70000000-0000-4000-8000-000000000005", notices[2].id, users[6][0], 360, null, null],
  ] as const;
  for (const [id, noticeId, userId, deliveredMinutes, seenMinutes, acknowledgedMinutes] of receipts) {
    await db.noticeReceipt.upsert({
      where: { noticeId_userId: { noticeId, userId } },
      create: {
        id, noticeId, userId,
        deliveredAt: new Date(now - deliveredMinutes * 60_000),
        seenAt: seenMinutes === null ? null : new Date(now - seenMinutes * 60_000),
        acknowledgedAt: acknowledgedMinutes === null ? null : new Date(now - acknowledgedMinutes * 60_000),
      }, update: {},
    });
  }

  console.log(`Seeded ${units.length} units, ${cohorts.length} classes, ${users.length} demo accounts, and ${notices.length} notices.`);
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await db.$disconnect(); });
