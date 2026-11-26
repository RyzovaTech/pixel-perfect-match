export type Service = 'make' | 'solve';
export type Stage = 'idea' | 'brief' | 'pricing' | 'payment' | 'engineering' | 'preview' | 'delivery';
export type ProjectStatus = 'draft' | 'awaiting-payment' | 'demo-payment-recorded';
export interface Attachment { name: string; size: number; type: string }
export interface Brief {
  name: string; description: string; category: string; objective: string; audience: string;
  brand: string; pages: number; requiredPages: string; design: string; references: string;
  technical: string; delivery: string; instructions: string; features: string[];
  repository: string; stack: string; expected: string; actual: string; reproduction: string; logs: string;
}
export interface PriceLine { label: string; amount: number }
export interface Quote { reviewRequired: boolean; lines: PriceLine[]; total: number; upfront: number; balance: number }
export interface ApprovedScope { brief: Brief; quote: Quote; approvedAt: string }
export interface Project {
  id: string; service: Service; brief: Brief; attachments: Attachment[];
  createdAt: string; updatedAt: string; submitted: boolean; status: ProjectStatus;
  approved: ApprovedScope | null; feedback: string[];
}
export interface EngineeringJob { projectId: string; status: 'not-connected' | 'queued' | 'running' | 'failed' | 'ready'; milestones: { title: string; status: 'pending' | 'complete' | 'failed' }[] }
export interface PreviewArtifact { kind: 'conceptual' | 'functional' | 'validated'; url: string | null; issues: string[] }
export interface DeliveryArtifact { kind: 'source' | 'repository' | 'documentation' | 'deployment' | 'validation'; available: boolean; url: string | null }
export const STAGES: { key: Stage; label: string }[] = [
  { key: 'idea', label: 'Idea' }, { key: 'brief', label: 'Project Brief' }, { key: 'pricing', label: 'Pricing' },
  { key: 'payment', label: 'Approval & Payment' }, { key: 'engineering', label: 'Engineering' },
  { key: 'preview', label: 'Testing & Preview' }, { key: 'delivery', label: 'Delivery' },
];
export function emptyProject(): Project {
  const now = new Date().toISOString();
  return { id: 'new-project', service: 'make', brief: { name: '', description: '', category: 'starter-website', objective: '', audience: '', brand: '', pages: 3, requiredPages: '', design: 'Clean & minimal', references: '', technical: '', delivery: 'Standard delivery', instructions: '', features: [], repository: '', stack: '', expected: '', actual: '', reproduction: '', logs: '' }, attachments: [], createdAt: now, updatedAt: now, submitted: false, status: 'draft', approved: null, feedback: [] };
}
