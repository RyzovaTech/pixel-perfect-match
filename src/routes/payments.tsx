import { createFileRoute } from '@tanstack/react-router';
import { ProjectList } from '@/components/studio/project-list';
export const Route=createFileRoute('/payments')({component:()=> <ProjectList mode="payments" />});
