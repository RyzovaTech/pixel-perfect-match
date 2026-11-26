import { categoryFor } from './catalogue';
import type { Brief } from './types';
export function missingFields(brief: Brief): string[] {
  const missing: string[] = [];
  for (const [key, label] of [['name', 'Project name'], ['description', 'Project description'], ['objective', 'Project objective'], ['audience', 'Target audience']] as const) if (!brief[key].trim()) missing.push(label);
  const category = categoryFor(brief.category);
  if (!category) missing.push('Project category');
  if (category?.kind === 'repair') { for (const [key, label] of [['repository', 'Existing website or repository'], ['expected', 'Expected behavior'], ['actual', 'Actual behavior'], ['reproduction', 'Reproduction steps']] as const) if (!brief[key].trim()) missing.push(label); }
  else if (!Number.isInteger(brief.pages) || brief.pages < 1) missing.push('Number of pages');
  if (brief.references.trim() && !brief.references.split('\n').filter(Boolean).every(isHttpUrl)) missing.push('Valid reference website links');
  return missing;
}
export function isHttpUrl(value: string) { try { const url = new URL(value.trim()); return url.protocol === 'https:' || url.protocol === 'http:'; } catch { return false; } }
export function completeness(brief: Brief) { const count = categoryFor(brief.category)?.kind === 'repair' ? 9 : 6; return Math.max(0, Math.round((count - missingFields(brief).length) / count * 100)); }
