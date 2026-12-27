import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config.js';
import { badRequest } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

/** Two places for photos: a private folder, or the StoredFile table. */
const inFolder = (name) => path.join(config.uploadDir, path.basename(name));
const stores = {
  disk: {
    async write(name, data) { await fs.mkdir(config.uploadDir, { recursive: true }); await fs.writeFile(inFolder(name), data); },
    read: (name) => fs.readFile(inFolder(name)),
    remove: (names) => Promise.all(names.map((n) => fs.rm(inFolder(n), { force: true }))),
  },
  database: {
    write: (fileName, data) => prisma.storedFile.create({ data: { fileName, data } }),
    read: async (fileName) => Buffer.from((await prisma.storedFile.findUniqueOrThrow({ where: { fileName } })).data),
    remove: (names) => prisma.storedFile.deleteMany({ where: { fileName: { in: names } } }),
  },
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4, fields: 20, fieldSize: 20 * 1024 },
});

/**
 * Accepts only real JPEG, PNG or WebP content (the file name and MIME header are not trusted) and
 * re-encodes it. Re-encoding drops hidden payloads and EXIF data such as the phone's GPS position.
 */
export async function storeImage(file) {
  let output;
  try {
    const image = sharp(file.buffer, { limitInputPixels: 40_000_000, failOn: 'error' });
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw new Error('unsupported format');
    output = await image.rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw badRequest('Photos must be valid JPEG, PNG or WebP images');
  }
  if (Math.min(output.info.width, output.info.height) < 32) throw badRequest('The photo is too small');
  const fileName = `${crypto.randomUUID()}.jpg`;
  await stores[config.storage].write(fileName, output.data);
  return { fileName, sizeBytes: output.info.size, width: output.info.width, height: output.info.height, buffer: output.data };
}

export const readImage = (fileName) => stores[config.storage].read(fileName);
export const removeImages = (images) => stores[config.storage].remove(images.map((i) => i.fileName));
