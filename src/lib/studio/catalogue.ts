import type { Service } from './types';
export interface Category { id: string; name: string; service: Service; kind: 'website' | 'app' | 'repair'; base: number; includedPages: number; manual: boolean }
export const CATALOGUE: Category[] = [
  { id: 'landing', name: 'Quick Landing Page', service: 'make', kind: 'website', base: 30, includedPages: 1, manual: false },
  { id: 'starter-website', name: 'Starter Website', service: 'make', kind: 'website', base: 120, includedPages: 3, manual: false },
  { id: 'portfolio', name: 'Portfolio Website', service: 'make', kind: 'website', base: 90, includedPages: 3, manual: false },
  { id: 'business', name: 'Business Website', service: 'make', kind: 'website', base: 180, includedPages: 5, manual: false },
  { id: 'advanced-website', name: 'Advanced Website', service: 'make', kind: 'website', base: 300, includedPages: 6, manual: false },
  { id: 'ecommerce', name: 'E-commerce Website', service: 'make', kind: 'app', base: 450, includedPages: 5, manual: false },
  { id: 'web-app', name: 'Interactive Web Application', service: 'make', kind: 'app', base: 350, includedPages: 3, manual: false },
  { id: 'mvp', name: 'MVP', service: 'make', kind: 'app', base: 500, includedPages: 4, manual: false },
  { id: 'saas', name: 'SaaS Application', service: 'make', kind: 'app', base: 0, includedPages: 0, manual: true },
  { id: 'custom', name: 'Custom Software', service: 'make', kind: 'app', base: 0, includedPages: 0, manual: true },
  { id: 'advanced-engineering', name: 'Advanced Engineering Project', service: 'make', kind: 'app', base: 0, includedPages: 0, manual: true },
  ...(['Bug Fix', 'UI Repair', 'Responsive Design Fix', 'API Troubleshooting', 'Integration Improvement', 'Performance Optimization', 'Advanced Debugging', 'Software Modernization', 'Custom Engineering Problem'] as const).map((name, index): Category => ({ id: `repair-${index}`, name, service: 'solve', kind: 'repair', base: [25, 40, 35, 60, 70, 80][index] ?? 0, includedPages: 0, manual: index >= 6 })),
];
export const FEATURE_PRICES: Record<string, number> = { 'Contact form': 15, 'SEO essentials': 20, 'Product / service catalogue': 30, 'Authentication': 50, 'Database': 75, 'Admin dashboard': 80, 'API integration': 45, 'Payment integration': 60 };
export const ADDITIONAL_PAGE_PRICE = 20;
export function categoryFor(id: string) { return CATALOGUE.find(category => category.id === id); }
export function featuresFor(kind: Category['kind']) { return kind === 'website' ? ['Contact form', 'SEO essentials', 'Product / service catalogue'] : kind === 'app' ? ['Authentication', 'Database', 'Admin dashboard', 'API integration', 'Payment integration'] : []; }
