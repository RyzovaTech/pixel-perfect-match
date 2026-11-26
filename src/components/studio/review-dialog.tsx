import { useState } from 'react';
import { ArrowRight, Check, ShieldCheck, AlertCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useStudio } from '@/lib/studio/store';
import { missingFields } from '@/lib/studio/brief';
import { estimate, usd } from '@/lib/studio/pricing';
import { categoryFor } from '@/lib/studio/catalogue';
import { mockPaymentAdapter } from '@/lib/studio/adapters';
export function ReviewDialog({ open, onOpenChange, onEngineering }: { open: boolean; onOpenChange: (value: boolean) => void; onEngineering: () => void }) {
  const { current, approve, update } = useStudio();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const missing = missingFields(current.brief);
  const quote = current.approved?.quote ?? estimate(current.brief);
  async function pay() {
    if (!current.approved) return;
    setBusy(true); setError('');
    try { await mockPaymentAdapter.recordDemoPayment(current.approved); update({ status: 'demo-payment-recorded' }); onOpenChange(false); onEngineering(); } catch { setError('Demo payment could not be recorded. Please try again.'); } finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={value => { onOpenChange(value); if (!value) setAgreed(false); }}><DialogContent className="dialog-scroll"><DialogHeader><div className="demo-label w-fit mb-2">Frontend demonstration</div><DialogTitle>{current.approved ? 'Approval & payment' : 'Review your project'}</DialogTitle><DialogDescription>{current.approved ? 'Your approved scope is locked. This payment is a demonstration only.' : 'Confirm the scope and estimated price before approving.'}</DialogDescription></DialogHeader>
    <div><h3 className="text-base font-semibold">{current.brief.name || 'Untitled project'}</h3><p className="text-xs text-muted-foreground mt-1">{categoryFor(current.brief.category)?.name}</p><p className="text-xs leading-6 my-4 whitespace-pre-wrap">{current.brief.description || 'Your project description will appear here.'}</p><dl className="text-[11px] space-y-2"><div><dt className="text-muted-foreground">Objective</dt><dd>{current.brief.objective || 'Not specified'}</dd></div><div><dt className="text-muted-foreground">Audience</dt><dd>{current.brief.audience || 'Not specified'}</dd></div><div><dt className="text-muted-foreground">Approved scope</dt><dd>{current.brief.pages} {current.service === 'solve' ? 'affected area(s)' : 'page(s) / screen(s)'} · {current.brief.features.join(', ') || 'Base service features'}</dd></div></dl>
    {missing.length > 0 && <div className="mt-5 rounded-md border border-border p-4"><h4 className="text-xs font-semibold flex gap-2"><AlertCircle className="size-4 text-warning" />Complete your brief to continue</h4><ul className="mt-2 text-[11px] leading-6 text-muted-foreground">{missing.map(label => <li key={label}>• {label}</li>)}</ul><Button variant="outline" className="mt-3 w-full text-xs" onClick={() => onOpenChange(false)}>Return to project brief</Button></div>}
    {quote.reviewRequired ? <div className="notice mt-5">Custom engineering review required. This scope cannot receive a reliable fixed estimate. Submit through your existing Ryzova service when connected.</div> : <dl className="details-list">{quote.lines.map(line => <div key={line.label}><dt>{line.label}</dt><dd>{usd(line.amount)}</dd></div>)}<div className="font-semibold"><dt>Estimated project total <span className="demo-label ml-2">Demo</span></dt><dd>{usd(quote.total)}</dd></div><div><dt>Required upfront payment</dt><dd>{usd(quote.upfront)}</dd></div><div><dt>Before final delivery</dt><dd>{usd(quote.balance)}</dd></div></dl>}
    <div className="my-5 text-[10px] text-muted-foreground leading-6"><p className="flex items-center gap-2"><Check className="size-3 text-success" />Source code, documentation and standard validation included</p><p>Scope is limited to your brief and selected features. Hosting, domains, third-party charges and additional revisions are not included. Out-of-scope work requires a new estimate.</p></div>
    {current.status === 'demo-payment-recorded' ? <div className="notice">Demo payment recorded. No money was charged. Backend verification is still required before engineering.</div> : current.approved ? <><div className="notice mb-4">Mock payment adapter · No money is charged and no card details are collected. This does not verify payment or start engineering.</div><Button onClick={pay} disabled={busy} className="w-full">{busy ? 'Recording…' : `Record demo payment · ${usd(quote.upfront)}`}<ArrowRight /></Button></> : <><label className="checkbox-row"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} /><span>I approve this scope and the demo estimated price.</span></label><Button disabled={!agreed || missing.length > 0 || quote.reviewRequired} className="w-full mt-2" onClick={() => { if (approve()) setAgreed(false); }}>Approve scope & continue<ArrowRight /></Button></>}
    {error && <p role="alert" className="text-destructive mt-3">{error}</p>}<p className="text-[9px] text-muted-foreground text-center mt-4 flex gap-1.5 justify-center items-center"><ShieldCheck className="size-3" />No live payments or engineering are connected.</p></div>
  </DialogContent></Dialog>;
}
