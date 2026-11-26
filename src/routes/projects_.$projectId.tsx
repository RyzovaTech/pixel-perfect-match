import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/components/studio/workspace';
export const Route = createFileRoute('/projects_/$projectId')({component: ProjectRoute});

function ProjectRoute(){const {projectId}=Route.useParams();return <Workspace key={projectId} projectId={projectId} />;}
