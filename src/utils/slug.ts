import crypto from 'node:crypto';

export function slugify(input: string, addRandomSuffix = false): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const safeBase = base || 'item';
  if (!addRandomSuffix) {
    return safeBase;
  }
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${safeBase}-${suffix}`;
}
