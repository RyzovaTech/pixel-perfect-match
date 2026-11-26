import { useRef, useState, useEffect } from 'react';
import { ArrowRight, ArrowUpRight, Plus, Paperclip, Link2, Github, CircleCheck, Box, Wrench, X, ShieldCheck, ChevronRight, Download, PanelRightOpen, PanelRightClose } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useStudio } from '@/lib/studio/store';
import { STAGES, type Stage } from '@/lib/studio/types';
import { isHttpUrl } from '@/lib/studio/brief';
import { completedIntakeStages } from '@/lib/studio/progress';
import { GithubConnection } from './github-connection';
import { BriefPanel } from './brief-panel';
import { ReviewDialog } from './review-dialog';
import { LifecycleView } from './lifecycle-views';
export function Workspace({ projectId }: { projectId?: string } = {}) {
  const studio = useStudio();
  const { current, updateBrief, update, changeService, storageError, ready } = studio;
  const [view, setView] = useState<Stage>('idea');
  const [briefOpen,setBriefOpen]=useState(false);
  const [githubOpen,setGithubOpen]=useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [linkMode, setLinkMode] = useState('');
  const [linkValue, setLinkValue] = useState('');
  const [linkError, setLinkError] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ready && projectId) studio.selectProject(projectId); }, [ready, projectId]);
  useEffect(() => { setView('idea'); setBriefOpen(false); setGithubOpen(false); setReviewOpen(false); setLinkMode(''); setLinkValue(''); setLinkError(''); setAttachmentError(''); }, [projectId]);
  useEffect(() => { if (current.id === 'new-project') { setView('idea'); setBriefOpen(false); setGithubOpen(false); setReviewOpen(false); setLinkMode(''); setLinkValue(''); setLinkError(''); setAttachmentError(''); } }, [current.id]);
  const completed=completedIntakeStages(current);
  function review() { setView(current.approved ? 'payment' : 'pricing'); setReviewOpen(true); }
  function navigateStage(stage: Stage) { setView(stage); setBriefOpen(false); if (stage === 'payment' || stage === 'pricing') setReviewOpen(true); }
  function continueToBrief() { if (!current.approved) update({ submitted: true }); setBriefOpen(false); setView('brief'); }
  function saveLink() {
    if (!isHttpUrl(linkValue)) { setLinkError('Enter a complete http:// or https:// link.'); return; }
    if (linkMode === 'repository') updateBrief({ repository: linkValue.trim() });
    else updateBrief({ references: [current.brief.references, linkValue.trim()].filter(Boolean).join('\n') });
    setLinkMode(''); setLinkValue(''); setLinkError('');
  }
  function exportBrief() { const blob = new Blob([JSON.stringify(current.brief, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${current.brief.name || 'project'}-brief.json`; a.click(); URL.revokeObjectURL(url); }
  if (!ready) return <main className="page-content" aria-busy="true">Loading local workspace…</main>;
  if (projectId && !studio.projects.some(p => p.id === projectId)) return <div className="page-content"><h2>Project not found on this device</h2><p className="page-lead">Local drafts are only available in the browser where they were saved.</p><Button asChild><a href="/">New project</a></Button></div>;
  if (projectId && current.id !== projectId) return <main className="page-content" aria-busy="true">Opening project…</main>;
  return <>
    <header className="studio-header"><div className="flex items-center gap-3 min-w-0 max-[760px]:ml-8"><span className="text-muted-foreground"><Box className="size-4" /></span><h1 className="truncate">{current.brief.name || 'New project'}</h1><span className="status-badge"><span className="status-dot" />{current.status === 'draft' ? 'Draft' : current.status === 'awaiting-payment' ? 'Awaiting payment' : 'Demo payment'}</span></div><div className="flex gap-4 items-center"><span className={`header-saved text-[10px] flex items-center gap-1.5 ${storageError ? 'text-warning' : 'text-muted-foreground'}`}><CircleCheck className="size-3.5" />{storageError ? 'Local save unavailable' : 'Saved locally'}</span><Button variant="outline" size="sm" className="text-[10px] h-8" onClick={exportBrief} title="Export project brief" aria-label="Export project brief"><Download /><span className="max-[760px]:hidden">Export brief</span></Button>{view==='idea'&&<Button variant="outline" size="sm" aria-label={briefOpen?'Close project brief panel':'Open project brief panel'} aria-expanded={briefOpen} aria-controls={briefOpen?'optional-brief':undefined} onClick={()=>setBriefOpen(v=>!v)}>{briefOpen?<PanelRightClose/>:<PanelRightOpen/>}<span className="max-[760px]:hidden">Brief</span></Button>}</div></header>
    <nav className="focus-progress" aria-label="Project lifecycle">
      <div className="focus-step"><span>{completed.length} of {STAGES.length} completed</span><progress aria-label="Completed project stages" value={completed.length} max={STAGES.length}/></div>
      <label className="focus-stage"><span className="sr-only">Go to project stage</span><select aria-label="Go to project stage" value={view} onChange={e=>navigateStage(e.target.value as Stage)}>{STAGES.map(stage=><option key={stage.key} value={stage.key}>{completed.includes(stage.key)?'✓ ':''}{stage.label}</option>)}</select></label>
    </nav>
    {view === 'idea' ? <div className={`focus-intake ${briefOpen?'with-brief':''}`}>
      <main className="idea-panel focus-idea">
        <div className="focus-intro">
          <h2 className="idea-heading">Your idea.<br /><span>Our engineering.</span></h2>
          <p className="intro-copy">What would you like us to build or solve?</p>
        </div>
        <div className="service-grid"><Button variant="ghost" className={`service-card ${current.service === 'make' ? 'selected' : ''}`} disabled={!!current.approved} onClick={() => changeService('make')} aria-pressed={current.service === 'make'}><div className="service-icon"><Box className="size-4" /></div><span className="service-title">Make something</span><span className="service-copy">A new website, app, or big idea.</span>{current.service === 'make' ? <CircleCheck className="service-check size-4" /> : <ArrowUpRight className="absolute top-4 right-4 size-4 text-muted-foreground" />}</Button><Button variant="ghost" className={`service-card ${current.service === 'solve' ? 'selected' : ''}`} disabled={!!current.approved} onClick={() => changeService('solve')} aria-pressed={current.service === 'solve'}><div className="service-icon"><Wrench className="size-4" /></div><span className="service-title">Solve a problem</span><span className="service-copy">Fix, improve, or untangle software.</span>{current.service === 'solve' ? <CircleCheck className="service-check size-4" /> : <ArrowUpRight className="absolute top-4 right-4 size-4 text-muted-foreground" />}</Button></div>
        <div className="suggestions">{(current.service === 'make' ? [{ name: 'Landing page', category: 'landing', pages: 1 }, { name: 'Business website', category: 'business', pages: 5 }, { name: 'Web application', category: 'web-app', pages: 3 }] : [{ name: 'Bug fix', category: 'repair-0', pages: 1 }, { name: 'UI repair', category: 'repair-1', pages: 1 }, { name: 'Performance', category: 'repair-5', pages: 1 }]).map(item => <Button key={item.category} variant="outline" disabled={!!current.approved} onClick={() => updateBrief({ category: item.category, pages: item.pages, features: [] })}>{item.name}<ChevronRight className="size-3" /></Button>)}</div>
        <div className="conversation">
          <div className="composer"><textarea aria-label="Describe your idea" placeholder={current.service === 'make' ? 'I’d like to build a website for my business…' : 'Tell us what isn’t working and what should happen…'} value={current.brief.description} disabled={!!current.approved} onChange={e => updateBrief({ description: e.target.value })} />
            {current.attachments.length > 0 && <div className="flex flex-wrap gap-2 mb-2">{current.attachments.map((file, index) => <span className="status-badge max-w-full" key={`${file.name}-${index}`}><Paperclip className="size-3 shrink-0" /><span className="truncate max-w-40">{file.name}</span><Button variant="ghost" className="size-4 p-0" title={`Remove ${file.name}`} disabled={!!current.approved} onClick={() => update({ attachments: current.attachments.filter((_, i) => i !== index) })}><X className="size-3" /></Button></span>)}</div>}
            <div className="composer-actions"><input className="hidden" ref={fileInput} type="file" multiple aria-label="Reference attachments" onChange={e => { const files = Array.from(e.target.files ?? []); if (current.attachments.length + files.length > 10) { setAttachmentError('Choose up to 10 reference files.'); e.target.value = ''; return; } if (files.some(file => file.size > 10 * 1024 * 1024)) { setAttachmentError('Each reference must be 10 MB or less.'); e.target.value = ''; return; } update({ attachments: [...current.attachments, ...files.map(file => ({ name: file.name, size: file.size, type: file.type }))] }); setAttachmentError('File names saved locally. File contents are not uploaded or retained.'); e.target.value = ''; }} /><Button variant="ghost" size="icon" className="size-7" title="Attach reference files" aria-label="Attach reference files" disabled={!!current.approved} onClick={() => fileInput.current?.click()}><Paperclip /></Button><Button variant="ghost" size="icon" className="size-7" title="Add website link" aria-label="Add website link" disabled={!!current.approved} onClick={() => setLinkMode('website')}><Link2 /></Button><Button variant="ghost" size="icon" className="size-7" title="GitHub connection" aria-label="GitHub connection" onClick={() => setGithubOpen(true)}><Github /></Button><Button className="send-button" aria-label="Continue to project brief" disabled={!current.brief.description.trim()} onClick={continueToBrief}>Continue <ArrowRight /></Button></div>
          </div>{attachmentError && <p role="status" className="text-[9px] text-muted-foreground mt-2">{attachmentError}</p>}<p className="composer-note flex justify-center items-center gap-1.5"><ShieldCheck className="size-3" />Free to describe. Pay only for your project.</p><p className="privacy-note">Please do not include passwords, private keys or API tokens.</p>
        </div>
      </main>
      {briefOpen&&<div id="optional-brief" className="optional-brief"><BriefPanel mobileHidden={false} compact onCollapse={()=>setBriefOpen(false)} onReview={()=>{setBriefOpen(false);review();}}/></div>}
    </div> : view === 'brief' ? <div className="focus-brief-wrap"><BriefPanel mobileHidden={false} onCollapse={() => setView('idea')} onReview={review} /></div> : <LifecycleView stage={view} onReview={review} />}
    <ReviewDialog open={reviewOpen} onOpenChange={value => { setReviewOpen(value); if (!value && !current.approved) setView('brief'); }} onEngineering={() => setView('engineering')} />
    <Dialog open={githubOpen} onOpenChange={setGithubOpen}><DialogContent className="dialog-scroll"><DialogHeader><DialogTitle>GitHub connection</DialogTitle><DialogDescription>Repository reference and permission settings.</DialogDescription></DialogHeader><GithubConnection onClose={()=>setGithubOpen(false)}/></DialogContent></Dialog>
    <Dialog open={!!linkMode} onOpenChange={open => { if (!open) { setLinkMode(''); setLinkError(''); } }}><DialogContent className="dialog-scroll"><DialogHeader><DialogTitle>{linkMode === 'repository' ? 'Add repository link' : 'Add reference website'}</DialogTitle><DialogDescription>Reference links are saved with your brief. They are not fetched or analyzed.</DialogDescription></DialogHeader><label className="field"><span className="field-label">{linkMode === 'repository' ? 'Repository URL' : 'Website URL'}</span><input autoFocus type="url" aria-label="Reference URL" value={linkValue} onChange={e => setLinkValue(e.target.value)} placeholder="https://…" /></label>{linkError && <p role="alert" className="text-destructive text-xs">{linkError}</p>}<Button onClick={saveLink}><Plus />Add link</Button></DialogContent></Dialog>
  </>;
}
