import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { emptyProject, type Project, type Brief, type Service } from './types';
import { categoryFor } from './catalogue';
import { estimate } from './pricing';
import { missingFields } from './brief';
const STORAGE_KEY = 'ryzova-studio-drafts-v1';
interface StudioState { projects: Project[]; current: Project; ready: boolean; storageError: boolean; theme: string; setTheme: (theme: string) => void; updateBrief: (patch: Partial<Brief>) => void; update: (patch: Partial<Project>) => void; changeService: (service: Service) => void; newProject: () => void; selectProject: (id: string) => void; approve: () => boolean; removeProject: (id: string) => void; clearDrafts: () => void; clearLocalWorkspace: () => boolean }
interface WorkspaceState {projects: Project[]; current: Project}
const StudioContext = createContext<StudioState | null>(null);
function isStoredProject(value: unknown): value is Project {
  if (!value || typeof value !== 'object') return false;
  const p = value as Project;
  if (typeof p.id !== 'string' || !p.id || p.id === 'new-project' || !p.brief || !['make','solve'].includes(p.service) || !['draft','awaiting-payment','demo-payment-recorded'].includes(p.status)) return false;
  const template = emptyProject().brief;
  if (!Object.entries(template).every(([key, initial]) => {
    const actual = p.brief[key as keyof Brief];
    return Array.isArray(initial) ? Array.isArray(actual) && actual.every(x=>typeof x==='string') : typeof actual === typeof initial;
  })) return false;
  if (!Array.isArray(p.attachments) || !p.attachments.every(a=>a && typeof a.name==='string' && typeof a.size==='number' && typeof a.type==='string') || !Array.isArray(p.feedback) || !p.feedback.every(x=>typeof x==='string')) return false;
  if (p.status === 'draft') return p.approved === null;
  const q = p.approved?.quote;
  return !!p.approved?.brief && !!q && Array.isArray(q.lines) && q.lines.every(l=>l && typeof l.label==='string' && Number.isFinite(l.amount)) && [q.total,q.upfront,q.balance].every(Number.isFinite);
}
export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkspaceState>(()=>({projects:[],current:emptyProject()}));
  const { projects, current } = state;
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [theme, setThemeValue] = useState('dark');
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { const parsed: unknown = JSON.parse(raw); if (!Array.isArray(parsed)) throw new Error('Invalid draft storage'); const valid=parsed.filter(isStoredProject); if(valid.length!==parsed.length) setStorageError(true); setState({projects:valid,current:valid.find(p=>p.status==='draft')??emptyProject()}); }
      const storedTheme = localStorage.getItem('ryzova-theme'); if (storedTheme === 'light') { setThemeValue('light'); document.documentElement.dataset['theme'] = 'light'; }
    } catch { setStorageError(true); }
    setReady(true);
  }, []);
  useEffect(() => { if (ready && !storageError) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); } catch { setStorageError(true); } } }, [projects, ready, storageError]);
  function mutate(transform: (previous: Project) => Project) {
    if(!ready) return;
    const id = crypto.randomUUID();
    const updatedAt = new Date().toISOString();
    setState(previous=>{
      const changed=transform(previous.current);
      if(changed===previous.current) return previous;
      const next={...changed,id:previous.current.id==='new-project'?id:previous.current.id,updatedAt};
      const exists=previous.projects.some(p=>p.id===next.id);
      return {current:next,projects:exists?previous.projects.map(p=>p.id===next.id?next:p):[next,...previous.projects]};
    });
  }
  function update(patch: Partial<Project>) { mutate(previous=>({...previous,...patch,...(previous.approved?{brief:previous.brief,approved:previous.approved,service:previous.service}:{} )})); }
  function updateBrief(patch: Partial<Brief>) { mutate(previous=>previous.approved?previous:{...previous,brief:{...previous.brief,...patch}}); }
  function changeService(service: Service) { const category = service==='make'?'starter-website':'repair-0'; mutate(previous=>previous.approved||previous.service===service?previous:{...previous,service,brief:{...previous.brief,category,features:[],pages:categoryFor(category)?.includedPages||1}}); }
  function approve() { const quote=estimate(current.brief); if(!ready||current.approved||missingFields(current.brief).length||quote.reviewRequired) return false; const approvedAt=new Date().toISOString(); mutate(previous=>{ const latest=estimate(previous.brief); return previous.approved||missingFields(previous.brief).length||latest.reviewRequired?previous:{...previous,status:'awaiting-payment',approved:{brief:structuredClone(previous.brief),quote:latest,approvedAt}}; }); return true; }
  function clearLocalWorkspace(){try {localStorage.removeItem(STORAGE_KEY);localStorage.removeItem('ryzova-theme');setState({projects:[],current:emptyProject()});setThemeValue('dark');document.documentElement.dataset['theme']='dark';setStorageError(false);return true;}catch{setStorageError(true);return false;}}
  function setTheme(value: string) { setThemeValue(value); document.documentElement.dataset['theme'] = value; try { localStorage.setItem('ryzova-theme', value); } catch { setStorageError(true); } }
  function removeProject(id: string) { setState(s=>({projects:s.projects.filter(p=>p.id!==id),current:s.current.id===id?emptyProject():s.current})); }
  return <StudioContext.Provider value={{projects,current,ready,storageError,theme,setTheme,updateBrief,update,changeService,newProject:()=>setState(s=>({...s,current:emptyProject()})),selectProject:id=>setState(s=>{const project=s.projects.find(p=>p.id===id);return project&&project!==s.current?{...s,current:project}:s;}),approve,removeProject,clearLocalWorkspace,clearDrafts:()=>{setState(s=>({projects:s.projects.filter(p=>p.status!=='draft'),current:s.current.status==='draft'?emptyProject():s.current}));}}}>{children}</StudioContext.Provider>;
}
export function useStudio() { const value=useContext(StudioContext); if(!value) throw new Error('StudioProvider is required'); return value; }
