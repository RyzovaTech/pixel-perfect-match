import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { emptyProject, type Project, type Brief, type Service } from './types';
import { categoryFor } from './catalogue';
import { estimate } from './pricing';
import { missingFields } from './brief';
const STORAGE_KEY = 'ryzova-studio-drafts-v1';
interface StudioState { projects: Project[]; current: Project; ready: boolean; storageError: boolean; theme: string; setTheme: (theme: string) => void; updateBrief: (patch: Partial<Brief>) => void; update: (patch: Partial<Project>) => void; changeService: (service: Service) => void; newProject: () => void; selectProject: (id: string) => void; approve: () => boolean; removeProject: (id: string) => void; clearDrafts: () => void }
const StudioContext = createContext<StudioState | null>(null);
export function StudioProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [current, setCurrent] = useState<Project>(() => emptyProject());
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [theme, setThemeValue] = useState('dark');
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { const parsed: unknown = JSON.parse(raw); if (Array.isArray(parsed)) { const valid = parsed.filter((p: Project) => p && typeof p.id === 'string' && p.brief && typeof p.brief.description === 'string' && Array.isArray(p.brief.features) && Array.isArray(p.attachments) && Array.isArray(p.feedback)); setProjects(valid); const draft = valid.find((p: Project) => p.status === 'draft'); if (draft) setCurrent(draft); } }
      const storedTheme = localStorage.getItem('ryzova-theme'); if (storedTheme === 'light') { setThemeValue('light'); document.documentElement.dataset['theme'] = 'light'; }
    } catch { setStorageError(true); }
    setReady(true);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); } catch { setStorageError(true); } } }, [projects, ready]);
  function update(patch: Partial<Project>) {
    setCurrent(previous => {
      const next = { ...previous, ...patch, id: previous.id === 'new-project' ? crypto.randomUUID() : previous.id, updatedAt: new Date().toISOString() };
      setProjects(all => { const index = all.findIndex(p => p.id === next.id); return index < 0 ? [next, ...all] : all.map(p => p.id === next.id ? next : p); });
      return next;
    });
  }
  function updateBrief(patch: Partial<Brief>) { if (current.approved) return; update({ brief: { ...current.brief, ...patch } }); }
  function changeService(service: Service) { if (current.approved) return; const category = service === 'make' ? 'starter-website' : 'repair-0'; const selected = categoryFor(category); update({ service, brief: { ...current.brief, category, features: [], pages: selected?.includedPages || 1 } }); }
  function approve() { const quote = estimate(current.brief); if (missingFields(current.brief).length || quote.reviewRequired) return false; update({ status: 'awaiting-payment', approved: { brief: structuredClone(current.brief), quote: structuredClone(quote), approvedAt: new Date().toISOString() } }); return true; }
  function setTheme(value: string) { setThemeValue(value); document.documentElement.dataset['theme'] = value; try { localStorage.setItem('ryzova-theme', value); } catch { setStorageError(true); } }
  function removeProject(id: string) { setProjects(all => all.filter(p => p.id !== id)); if (current.id === id) setCurrent(emptyProject()); }
  return <StudioContext.Provider value={{ projects, current, ready, storageError, theme, setTheme, updateBrief, update, changeService, newProject: () => setCurrent(emptyProject()), selectProject: id => { const project = projects.find(p => p.id === id); if (project) setCurrent(project); }, approve, removeProject, clearDrafts: () => { setProjects(all => all.filter(p => p.status !== 'draft')); if (current.status === 'draft') setCurrent(emptyProject()); } }}>{children}</StudioContext.Provider>;
}
export function useStudio() { const value = useContext(StudioContext); if (!value) throw new Error('StudioProvider is required'); return value; }
