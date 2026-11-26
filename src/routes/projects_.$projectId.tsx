import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/studio/workspace';
export const Route = createFileRoute('/projects_/$projectId')({component: Workspace});
