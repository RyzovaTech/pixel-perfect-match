import type { ApprovedScope, DeliveryArtifact, EngineeringJob, PreviewArtifact, Project } from './types';
export interface PaymentAdapter { recordDemoPayment(scope: ApprovedScope): Promise<{ mode: 'mock'; amount: number; verified: false }> }
export const mockPaymentAdapter: PaymentAdapter = { async recordDemoPayment(scope) { return { mode: 'mock', amount: scope.quote.upfront, verified: false }; } };
export interface EngineeringAdapter { getStatus(project: Project): Promise<EngineeringJob>; startVerifiedJob(projectId: string): Promise<never> }
export const engineeringAdapter: EngineeringAdapter = {
  async getStatus(project) { return { projectId: project.id, status: 'not-connected', milestones: ['Requirements validation', 'Architecture planning', 'Blueprint generation', 'Code generation', 'Build verification', 'Testing', 'Error correction', 'Quality review', 'Preview preparation'].map(title => ({ title, status: 'pending' })) }; },
  async startVerifiedJob() { throw new Error('Engineering requires the existing backend to verify scope and payment.'); },
};
export const previewAdapter = { getPreview(): PreviewArtifact { return { kind: 'conceptual', url: null, issues: [] }; } };
export const deliveryAdapter = { getArtifacts(): DeliveryArtifact[] { return ['source', 'repository', 'documentation', 'deployment', 'validation'].map(kind => ({ kind: kind as DeliveryArtifact['kind'], available: false, url: null })); } };
