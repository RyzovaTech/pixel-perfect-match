import { Link } from '@tanstack/react-router';
import { useStudio } from '@/lib/studio/store';
import { usd } from '@/lib/studio/pricing';
import { Button } from '@/components/ui/button';
export function ProjectList({ mode }: { mode: 'projects' | 'drafts' | 'engineering' | 'completed' | 'payments' }) {
 const {projects,newProject,selectProject,ready}=useStudio();
 const rows=projects.filter(p=>mode==='projects'||(mode==='drafts'&&p.status==='draft')||(mode==='payments'&&p.approved));
 const title={projects:'My Projects',drafts:'Drafts',engineering:'In Progress',completed:'Completed Projects',payments:'Payments'}[mode];
 return <main className="page-content"><h2>{title}</h2><p className="page-lead">Local workspace · no live backend connected.</p>{!ready?<p>Loading local drafts…</p>:rows.length===0?<p>No projects in this section yet.</p>:rows.map(p=><div className="project-row" key={p.id}><div className="project-row-main"><h3>{p.brief.name||'Untitled project'}</h3><p>{p.status==='draft'?'Draft':p.status==='awaiting-payment'?'Awaiting payment':'Demo payment · unverified'}</p>{p.approved&&<p>Demo total: {usd(p.approved.quote.total)} · balance: {usd(p.approved.quote.balance)}</p>}</div><Button asChild variant="outline"><Link to="/projects/$projectId" params={{projectId:p.id}} onClick={()=>selectProject(p.id)}>Continue project</Link></Button></div>)}<Button className="mt-6" asChild><Link to="/" onClick={newProject}>New project</Link></Button></main>;
}
