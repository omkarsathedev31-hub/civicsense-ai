/** Reference data every installation needs. Safe to run repeatedly; existing settings are not overwritten. */
export const DEPARTMENTS = [
  ['ROADS', 'Roads Department', 'Road surface, potholes and speed breakers', 'ROAD_DAMAGE'],
  ['SANITATION', 'Sanitation Department', 'Garbage collection and street cleaning', 'GARBAGE'],
  ['WATER', 'Water Supply Department', 'Water mains, leaks and public taps', 'WATER_LEAKAGE'],
  ['ELECTRICAL', 'Electrical Department', 'Streetlights and public electrical fittings', 'STREETLIGHT'],
  ['DRAINAGE', 'Drainage and Sewerage Department', 'Drains, sewers and manholes', 'DRAINAGE'],
  ['PUBLIC_WORKS', 'Public Works Department', 'Footpaths, parks, shelters and buildings', 'INFRASTRUCTURE'],
];
// Names and base severities match ai-service/app/categories.py
const CATEGORIES = [
  ['ROAD_DAMAGE', 'Road potholes and damaged roads', 0.6], ['GARBAGE', 'Garbage accumulation', 0.45], ['WATER_LEAKAGE', 'Water leakage', 0.55],
  ['STREETLIGHT', 'Damaged streetlight', 0.5], ['DRAINAGE', 'Drainage and sewage problem', 0.65], ['INFRASTRUCTURE', 'Broken public infrastructure', 0.45],
];
const SLA = { CRITICAL: 24, HIGH: 72, MEDIUM: 168, LOW: 336 };

export async function loadReferenceData(prisma) {
  for (const [code, name, baseSeverity] of CATEGORIES) await prisma.category.upsert({ where: { code }, update: {}, create: { code, name, baseSeverity } });
  for (const [code, name, description, category] of DEPARTMENTS) {
    await prisma.department.upsert({ where: { code }, update: {}, create: { code, name, description, categories: { connect: { code: category } } } });
  }
  for (const [priority, hours] of Object.entries(SLA)) await prisma.slaPolicy.upsert({ where: { priority }, update: {}, create: { priority, hours } });
}
