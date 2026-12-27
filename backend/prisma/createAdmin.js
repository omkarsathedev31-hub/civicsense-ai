/**
 * Creates the first administrator of a real installation and loads the reference data (no demo records).
 * Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in the environment for this one command.
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { emailSchema, passwordSchema } from '../src/middleware/validate.js';
import { loadReferenceData } from './reference.js';

const prisma = new PrismaClient();
try {
  const email = emailSchema.parse(process.env.ADMIN_EMAIL);
  const passwordHash = await bcrypt.hash(passwordSchema.parse(process.env.ADMIN_PASSWORD), 12);
  await loadReferenceData(prisma);
  await prisma.user.create({ data: { name: process.env.ADMIN_NAME || 'Administrator', email, passwordHash, role: 'ADMIN' } });
  console.log('Administrator created:', email);
} catch (e) {
  console.error('Failed:', e.issues?.map((i) => i.message).join('; ') ?? e.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
