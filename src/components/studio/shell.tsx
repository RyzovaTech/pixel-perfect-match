import { useState } from 'react';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { Plus, Layers3, FileText, CircleDashed, CircleCheck, CreditCard, Settings2, CircleHelp, ArrowUpRight, PanelLeftClose, PanelLeftOpen, ChevronDown, X, Folder } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandMark } from './brand';
import { useStudio } from '@/lib/studio/store';
export function StudioShell() {
  const { projects, newProject, selectProject } = useStudio();
  const [collapsed, setCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = useRouterState({ select: state => state.location.pathname });
  const nav = [
    { label: 'My Projects', to: '/projects' as const, icon: Layers3, count: projects.length },
    { label: 'Drafts', to: '/drafts' as const, icon: FileText, count: projects.filter(p => p.status === 'draft').length },
    { label: 'In Progress', to: '/engineering' as const, icon: CircleDashed, count: 0 },
    { label: 'Completed Projects', to: '/completed' as const, icon: CircleCheck, count: 0 },
    { label: 'Payments', to: '/payments' as const, icon: CreditCard, count: projects.filter(p=>p.approved).length },
  ];
  return <div className="studio-shell">
    <aside className={`studio-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Main navigation">
      <Link to="/" className="brand" onClick={() => setMobileOpen(false)}><BrandMark /><div className="expanded-only"><div className="brand-name">ryzova<span className="text-brand-text">.</span></div><div className="brand-sub">Studio</div></div></Link>
      <Button className="new-project-button mt-8 w-full justify-start gap-2 text-xs" asChild title="New project" aria-label="New project"><Link to="/" onClick={() => { newProject(); setMobileOpen(false); }}><Plus /><span className="expanded-only">New Project</span></Link></Button>
      <div className="nav-label expanded-only">Workspace</div>
      <nav className="mt-4 space-y-1">{nav.map(item => <Button key={item.to} asChild variant="ghost" className={`nav-item ${pathname === item.to ? 'active' : ''}`} title={item.label} aria-label={item.label}><Link to={item.to} onClick={() => setMobileOpen(false)}><item.icon /><span className="expanded-only">{item.label}</span>{item.count > 0 && <span className="nav-count expanded-only">{item.count}</span>}</Link></Button>)}</nav>
      <div className="expanded-only"><div className="nav-label">Recent projects</div>{projects.slice(0, 3).map(project => <Button key={project.id} asChild variant="ghost" className="nav-item h-auto min-h-12 py-2"><Link to="/projects/$projectId" params={{ projectId: project.id }} onClick={() => { selectProject(project.id); setMobileOpen(false); }}><Folder className="text-muted-foreground" /><div className="min-w-0 text-left"><p className="max-w-36 truncate text-[11px] text-foreground">{project.brief.name || 'Untitled project'}</p><p className="mt-1 text-[9px]">{project.status === 'draft' ? 'Draft' : project.status === 'awaiting-payment' ? 'Awaiting demo payment' : 'Demo · awaiting verification'}</p></div></Link></Button>)}{projects.length === 0 && <p className="px-3 text-[10px] leading-5 text-muted-foreground">A little empty, for now.<br />Your projects will appear here.</p>}</div>
      <div className="mt-auto pt-6 space-y-1">
        <Button asChild variant="ghost" className={`nav-item ${pathname === '/settings' ? 'active' : ''}`} title="Settings" aria-label="Settings"><Link to="/settings" onClick={() => setMobileOpen(false)}><Settings2 /><span className="expanded-only">Settings</span></Link></Button>
        <Button asChild variant="ghost" className={`nav-item ${pathname === '/support' ? 'active' : ''}`} title="Help & Support" aria-label="Help & Support"><Link to="/support" onClick={() => setMobileOpen(false)}><CircleHelp /><span className="expanded-only">Help & Support</span></Link></Button>
        <Button asChild variant="ghost" className="nav-item" title="Visit Ryzova" aria-label="Visit Ryzova"><a href="https://ryzova.com" target="_blank" rel="noreferrer"><ArrowUpRight /><span className="expanded-only">Visit ryzova.com</span></a></Button>
      </div>
      <div className="guest-profile mt-5 border-t border-border pt-4 flex items-center gap-3 px-2"><div className="size-8 shrink-0 rounded-full bg-secondary grid place-items-center text-[11px] font-semibold">G</div><div className="expanded-only min-w-0 flex-1"><p className="text-[11px] font-semibold">Guest workspace</p><p className="text-[9px] text-muted-foreground mt-1">Local development</p></div><Button variant="ghost" size="icon" className="expanded-only size-6" title="Account settings" asChild><Link to="/settings"><ChevronDown /></Link></Button></div>
      <Button variant="ghost" className="mt-3 h-6 text-muted-foreground" aria-label={mobileOpen ? 'Close navigation' : collapsed ? 'Expand navigation' : 'Collapse navigation'} title={mobileOpen ? 'Close navigation' : collapsed ? 'Expand navigation' : 'Collapse navigation'} onClick={() => { if (mobileOpen) setMobileOpen(false); else setCollapsed(!collapsed); }}>{mobileOpen ? <X /> : collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</Button>
    </aside>
    <div className="studio-content"><Outlet /></div>
    {!mobileOpen && <Button variant="ghost" size="icon" title="Open navigation" aria-label="Open navigation" className="fixed left-2 top-3 z-30 hidden max-[760px]:flex size-8" onClick={() => setMobileOpen(true)}><PanelLeftOpen /></Button>}
  </div>;
}
