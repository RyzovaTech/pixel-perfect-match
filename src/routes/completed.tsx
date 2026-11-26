import { createFileRoute } from '@tanstack/react-router';
import { ProjectList } from '@/components/studio/project-list';
export const Route=createFileRoute('/completed')({component:()=> <ProjectList mode="completed" />});
