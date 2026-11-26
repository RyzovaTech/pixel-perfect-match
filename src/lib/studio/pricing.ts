import { ADDITIONAL_PAGE_PRICE, categoryFor, FEATURE_PRICES } from './catalogue';
import type { Brief, Quote } from './types';
export const usd = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value);
export function paymentTerms(total: number) { const upfront = total <= 30 ? total : Math.round(total * 50) / 100; return { upfront, balance: total - upfront }; }
export function estimate(brief: Brief): Quote {
  const category = categoryFor(brief.category);
  if (!category || category.manual || brief.pages > 20 || (category.kind === 'repair' && (!brief.repository.trim() || !brief.actual.trim()))) return { reviewRequired: true, lines: [], total: 0, upfront: 0, balance: 0 };
  const lines = [{ label: category.name, amount: category.base }];
  if (category.kind !== 'repair' && brief.pages > category.includedPages) lines.push({ label: `${brief.pages - category.includedPages} additional page(s)`, amount: (brief.pages - category.includedPages) * ADDITIONAL_PAGE_PRICE });
  for (const feature of brief.features) { const amount = FEATURE_PRICES[feature]; if (amount !== undefined) lines.push({ label: feature, amount }); }
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  return { reviewRequired: false, lines, total, ...paymentTerms(total) };
}
