/**
 * Development seed: demonstration accounts and SAMPLE complaints (fictional, addresses marked "[sample]").
 * Refuses to run in production (unless ALLOW_DEMO_DATA=true marks a public demonstration) or when complaints already exist, so it can never delete or mix with real data.
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { impactScore } from '../src/lib/scoring.js';
import { passwordSchema } from '../src/middleware/validate.js';
import { DEPARTMENTS, loadReferenceData } from './reference.js';

const prisma = new PrismaClient();
const DAY = 86400_000;
const ago = (days) => new Date(Date.now() - days * DAY);

// category, title, description, lat, lng, place, daysAgo, status, priority, daysToResolve, severity
const SAMPLES = [
  ['ROAD_DAMAGE', 'Deep pothole near the bus stop', 'A deep pothole has formed near the bus stop. Two-wheelers swerve to avoid it.', 18.5204, 73.8567, 'MAIN_ROAD', 58, 'RESOLVED', 'HIGH', 2, 0.8],
  ['ROAD_DAMAGE', 'Pothole has returned at the same junction', 'The repaired patch has broken again after rain.', 18.5207, 73.8571, 'MAIN_ROAD', 31, 'RESOLVED', 'HIGH', 5, 0.7],
  ['ROAD_DAMAGE', 'रस्त्यावर मोठा खड्डा', 'बस स्टॉपजवळ रस्त्यावर पुन्हा मोठा खड्डा पडला आहे. कृपया दुरुस्त करा.', 18.5202, 73.8564, 'MAIN_ROAD', 6, 'IN_PROGRESS', 'HIGH', null, 0.8],
  ['ROAD_DAMAGE', 'Broken road surface in the lane', 'The asphalt has come off along about ten metres of the lane.', 18.5312, 73.8446, 'RESIDENTIAL', 3, 'SUBMITTED', 'MEDIUM', null, 0.6],
  ['GARBAGE', 'Garbage not collected for a week', 'The bins are overflowing and there is a strong smell.', 18.5089, 73.8259, 'MARKET', 24, 'RESOLVED', 'MEDIUM', 3, 0.45],
  ['GARBAGE', 'कचरे का ढेर', 'बाज़ार के पास कचरे का बड़ा ढेर है और बदबू आ रही है।', 18.5093, 73.8263, 'MARKET', 9, 'ASSIGNED', 'MEDIUM', null, 0.65],
  ['GARBAGE', 'Waste dumped beside the school wall', 'Construction waste and plastic are dumped beside the school wall.', 18.5167, 73.8415, 'SCHOOL_HOSPITAL', 2, 'UNDER_REVIEW', 'HIGH', null, 0.5],
  ['WATER_LEAKAGE', 'Water main leaking on the footpath', 'Clean water has been flowing from a cracked pipe since Monday.', 18.5246, 73.8410, 'MAIN_ROAD', 15, 'RESOLVED', 'HIGH', 1, 0.55],
  ['WATER_LEAKAGE', 'पाईपलाईन मधून पाणी गळती', 'सोसायटीच्या गेटजवळ पाईपलाईन मधून पाणी गळती होत आहे.', 18.4967, 73.8580, 'RESIDENTIAL', 4, 'IN_PROGRESS', 'MEDIUM', null, 0.55],
  ['STREETLIGHT', 'Three streetlights not working', 'Three lights in a row are off and the road is dark at night.', 18.5362, 73.8940, 'RESIDENTIAL', 19, 'RESOLVED', 'MEDIUM', 9, 0.5],
  ['STREETLIGHT', 'Light pole with exposed wires', 'The cover is missing and live wires can be touched. Children play here.', 18.5018, 73.8636, 'SCHOOL_HOSPITAL', 1.5, 'SUBMITTED', 'CRITICAL', null, 0.7],
  ['DRAINAGE', 'Drain overflowing onto the road', 'Dirty water flows across the road every morning.', 18.5128, 73.8790, 'MARKET', 12, 'REOPENED', 'HIGH', null, 0.65],
  ['DRAINAGE', 'Open manhole without a cover', 'The manhole has no cover. Someone may fall in at night.', 18.5279, 73.8745, 'MAIN_ROAD', 0.4, 'ASSIGNED', 'CRITICAL', null, 0.85],
  ['INFRASTRUCTURE', 'Broken bench in the park', 'Two planks of the bench are broken.', 18.5150, 73.8478, 'OTHER', 27, 'REJECTED', 'LOW', null, 0.3],
  ['INFRASTRUCTURE', 'Footbridge railing is loose', 'The railing moves when people lean on it.', 18.5290, 73.8520, 'MAIN_ROAD', 7, 'UNDER_REVIEW', 'MEDIUM', null, 0.6],
];
const PATHS = {
  SUBMITTED: ['SUBMITTED'], UNDER_REVIEW: ['SUBMITTED', 'UNDER_REVIEW'], ASSIGNED: ['SUBMITTED', 'ASSIGNED'], IN_PROGRESS: ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS'],
  RESOLVED: ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'], REOPENED: ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REOPENED'], REJECTED: ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'],
};

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_DATA !== 'true') throw new Error('The demonstration seed must not run in production.');
  const password = passwordSchema.safeParse(process.env.SEED_PASSWORD);
  if (!password.success) throw new Error('Set SEED_PASSWORD in backend/.env (at least 8 characters, with a letter and a number).');
  await loadReferenceData(prisma);
  if (await prisma.complaint.count()) return console.log('Complaints already exist, so no demonstration data was added.');
  const passwordHash = await bcrypt.hash(password.data, 12);
  const account = (email, name, role, extra = {}) => prisma.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash, ...extra } });

  const admin = await account('admin@civicsense.test', 'Demo Administrator', 'ADMIN');
  const citizens = [await account('citizen@civicsense.test', 'Demo Citizen One', 'CITIZEN'), await account('citizen2@civicsense.test', 'Demo Citizen Two', 'CITIZEN')];
  const teams = {};
  for (const [code, name, , category] of DEPARTMENTS) {
    const department = await prisma.department.findUniqueOrThrow({ where: { code } });
    const slug = code.toLowerCase().replace('_', '');
    const officer = await account(`${slug}@civicsense.test`, `Demo Officer (${name.split(' ')[0]})`, 'OFFICER', { departmentId: department.id });
    const worker = await prisma.fieldWorker.create({ data: { name: `Demo Worker (${name.split(' ')[0]})`, phone: '0000000000', skill: 'General repairs', departmentId: department.id } });
    teams[category] = { department, officer, worker };
  }
  const sla = Object.fromEntries((await prisma.slaPolicy.findMany()).map((p) => [p.priority, p.hours]));
  for (const [n, [code, title, description, latitude, longitude, placeType, days, status, priority, took, severity]] of SAMPLES.entries()) {
    const { department, officer, worker } = teams[code];
    const createdAt = ago(days);
    const steps = PATHS[status];
    const span = (took ?? days * 0.8) * DAY;
    const at = (i) => new Date(+createdAt + (steps.length > 1 ? (span * i) / (steps.length - 1) : 0));
    const slaStartAt = status === 'REOPENED' ? at(steps.length - 1) : createdAt;
    const citizen = citizens[n % 2];
    const assigned = steps.includes('ASSIGNED');
    await prisma.complaint.create({
      data: {
        title, description, status, priority, prioritySource: 'MANUAL', severity, createdAt, slaStartAt, scoredAt: new Date(), dueAt: new Date(+slaStartAt + sla[priority] * 3600_000),
        resolvedAt: status === 'RESOLVED' ? at(steps.length - 1) : null, reopenCount: status === 'REOPENED' ? 1 : 0, aiStatus: 'PENDING',
        impactScore: impactScore({ reporters: 1, severity, placeType, hoursOpen: (took ?? days) * 24 }).score,
        citizen: { connect: { id: citizen.id } }, category: { connect: { code } }, department: { connect: { id: department.id } },
        location: { create: { latitude, longitude, placeType, address: `[sample] Demonstration address ${n + 1}, Pune` } },
        history: { create: steps.map((s, i) => ({ fromStatus: steps[i - 1] ?? null, toStatus: s, createdAt: at(i), changedById: i === 0 || s === 'REOPENED' ? citizen.id : officer.id, note: 'Sample data' })) },
        ...(assigned && {
          assignments: { create: { officerId: officer.id, fieldWorkerId: worker.id, assignedById: admin.id, createdAt: at(1), isActive: ['ASSIGNED', 'IN_PROGRESS'].includes(status), note: 'Sample data' } },
        }),
      },
    });
  }
  console.log(`Added ${SAMPLES.length} sample complaints.\nAccounts (password = SEED_PASSWORD): admin@, citizen@, citizen2@, ${DEPARTMENTS.map(([c]) => `${c.toLowerCase().replace('_', '')}@`).join(', ')} civicsense.test`);
}

main().catch((e) => { console.error('Seed failed:', e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
