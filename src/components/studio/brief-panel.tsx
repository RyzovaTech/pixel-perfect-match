import { FileText, PanelRightClose, ArrowRight, ChevronDown, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStudio } from '@/lib/studio/store';
import { categoryFor, CATALOGUE, featuresFor } from '@/lib/studio/catalogue';
import { completeness } from '@/lib/studio/brief';
import { estimate, usd } from '@/lib/studio/pricing';
import { assessLegacyScope } from '@/lib/studio/legacy-contract';
import type { Brief } from '@/lib/studio/types';
import { useState } from 'react';
export function BriefField({ label, value, onChange, required = false, multiline = false, placeholder = '', hint = '', type = 'text', disabled = false }: { label: string; value: string | number; onChange: (value: string) => void; required?: boolean; multiline?: boolean; placeholder?: string; hint?: string; type?: string; disabled?: boolean }) {
  return <label className="field"><span className="field-label">{label}{required && <span className="required">*</span>}{!required && <span className="ml-auto text-[9px] text-muted-foreground font-normal">Optional</span>}</span>{multiline ? <textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} /> : <input aria-label={label} type={type} min={type === 'number' ? 1 : undefined} max={type === 'number' ? 100 : undefined} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} />}{hint && <div className="field-hint">{hint}</div>}</label>;
}
export function BriefPanel({ onCollapse, onReview, mobileHidden }: { onCollapse: () => void; onReview: () => void; mobileHidden: boolean }) {
  const { current, updateBrief } = useStudio();
  const [more, setMore] = useState(false);
  const brief = current.brief;
  const category = categoryFor(brief.category);
  const quote = current.approved?.quote ?? estimate(brief);
  const percent = completeness(brief);
  const compatibility = assessLegacyScope(brief);
  const locked = current.approved !== null;
  const field = (key: keyof Brief, label: string, required = false, multiline = false, placeholder = '') => <BriefField label={label} value={typeof brief[key] === 'string' ? brief[key] as string : ''} onChange={value => updateBrief({ [key]: value })} required={required} multiline={multiline} placeholder={placeholder} disabled={locked} />;
  return <aside className={`brief-panel ${mobileHidden ? 'mobile-hidden' : ''}`} aria-label="Project Brief">
    <div className="brief-header"><div className="flex justify-between items-center"><h2 className="brief-heading"><FileText className="size-4 text-muted-foreground" />Project Brief</h2><Button variant="ghost" size="icon" className="size-6 text-muted-foreground" title="Collapse project brief" onClick={onCollapse}><PanelRightClose /></Button></div><p className="mt-2 text-[10px] text-muted-foreground">A clear brief. A better build.</p><div className="brief-progress"><span>Brief completeness</span><span className="text-brand-text font-mono">{percent}%</span></div><div className="progress-track"><progress value={percent} max={100} aria-label="Brief completeness" /></div></div>
    <div className="brief-scroll">
      {locked && <div className="notice mb-5 flex gap-2"><LockKeyhole className="size-4 shrink-0 mt-1" />Approved scope is locked. Start a new project for additional work.</div>}
      <div className="form-section-title">Project essentials</div>
      {field('name', 'Project name', true, false, 'Give your project a name')}
      <label className="field"><span className="field-label">Project category <span className="required">*</span></span><select aria-label="Project category" value={brief.category} disabled={locked} onChange={e => { const next = categoryFor(e.target.value); updateBrief({ category: e.target.value, pages: next?.includedPages || 1, features: [] }); }}>{CATALOGUE.filter(c => c.service === current.service).map(c => <option key={c.id} value={c.id}>{c.name}{c.manual ? ' · Manual review' : ''}</option>)}</select></label>
      {field('description', current.service === 'solve' ? 'Problem description' : 'Project description', true, true, 'Describe what you would like us to build…')}
      <p className="field-hint -mt-3 mb-5 flex items-center gap-1.5"><span className="size-1 rounded-full bg-success" />Synced with your idea</p>
      {field('objective', 'Project objective', true, false, 'What should this project achieve?')}
      {field('audience', 'Target audience', true, false, 'Who are we building this for?')}
      <div className="form-section-title mt-7">{category?.kind === 'repair' ? 'Problem details' : 'Scope & requirements'}</div>
      {category?.kind === 'repair' ? <>{field('repository', 'Existing website or repository', true, false, 'https://…')}{field('stack', 'Current technology stack', false, false, 'e.g. React, WordPress')}{field('expected', 'Expected behavior', true, true)}{field('actual', 'Actual behavior', true, true)}{field('reproduction', 'Reproduction steps', true, true)}{field('logs', 'Error logs', false, true)}</> : <>
        {category?.kind === 'website' && field('brand', 'Business or brand name', false, false, 'Your brand name')}
        <BriefField label={category?.kind === 'app' ? 'Number of screens' : 'Number of pages'} value={brief.pages} type="number" required disabled={locked} onChange={value => updateBrief({ pages: Math.max(1, Math.min(100, Number(value) || 1)) })} hint={category?.manual ? 'Final scope requires an engineering review.' : `${category?.includedPages ?? 0} included in the base service.`} />
        {field('requiredPages', category?.kind === 'app' ? 'Core functionality' : 'Required pages', false, true, category?.kind === 'app' ? 'Describe the main workflows…' : 'Home, About, Services, Contact…')}
        <p className="field-label mb-1">Required features <span className="ml-auto text-[9px] text-muted-foreground">Optional</span></p>
        {featuresFor(category?.kind ?? 'website').map(feature => <label className="checkbox-row" key={feature}><input type="checkbox" checked={brief.features.includes(feature)} disabled={locked} onChange={e => updateBrief({ features: e.target.checked ? [...brief.features, feature] : brief.features.filter(f => f !== feature) })} />{feature}</label>)}
        {category?.kind === 'website' && <div className="flex gap-2 items-center text-[9px] text-muted-foreground mt-2"><span className="text-success">✓</span>Responsive design included</div>}
      </>}
      <div className="form-section-title mt-7">Design direction</div>
      <label className="field"><span className="field-label">Design preferences <span className="ml-auto text-[9px] text-muted-foreground font-normal">Optional</span></span><select aria-label="Design preferences" value={brief.design} disabled={locked} onChange={e => updateBrief({ design: e.target.value })}>{['Clean & minimal', 'Bold & expressive', 'Professional & corporate', 'Playful & friendly', 'Match existing brand'].map(value => <option key={value}>{value}</option>)}</select></label>
      {field('references', 'Reference websites', false, true, 'https://example.com\nOne link per line')}
      <Button variant="ghost" className="w-full justify-between px-0 text-[11px] text-muted-foreground" onClick={() => setMore(!more)}>Technical & delivery preferences<ChevronDown className={more ? 'rotate-180' : ''} /></Button>
      {more && <div className="mt-5">{field('technical', category?.kind === 'app' ? 'User roles, security & technical needs' : 'Technical requirements', false, true)}{field('delivery', 'Delivery & hosting preferences', false, false)}{field('instructions', 'Content availability & additional instructions', false, true)}</div>}
    </div>
    <div className="estimate-panel">{compatibility.kind !== "incomplete" && <p className="text-[10px] leading-5 text-muted-foreground mb-2" role="status">{current.attachments.length ? "Reference attachments need engineering review." : compatibility.reason}</p>}<div className="estimate-label"><span>Estimated project total</span><span className="demo-label">Demo pricing</span></div>{quote.reviewRequired ? <p className="text-sm font-medium py-3">Custom engineering review required.</p> : <div className="price-total">{usd(quote.total)}<small>USD</small></div>}<p className="estimate-footnote">{quote.reviewRequired ? 'A final quote needs an engineering review.' : `${usd(quote.upfront)} upfront · ${quote.balance ? '50% before final delivery' : '100% before engineering'}`}</p><Button className="review-button" onClick={onReview}>Review brief & pricing<ArrowRight className="ml-auto" /></Button><p className="text-[8px] text-center text-muted-foreground mt-3">No payment until you approve the scope.</p></div>
  </aside>;
}
