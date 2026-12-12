import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Globe, Layers, Smartphone, Wrench, CheckCircle2, Compass, Code2, PackageCheck } from "lucide-react";
import { BrandMark } from "@/components/studio/brand";

export const Route = createFileRoute("/")({
  component: StudioHome,
  head: () => ({ meta: [
    { title: "Ryzova Studio — Your idea. Our engineering." },
    { name: "description", content: "Software development, websites and applications by Ryzova Studio." },
  ] }),
});
const services = [
  { title: "Websites", detail: "Responsive landing pages, business websites and online stores.", icon: Globe, examples: "Business presence · Landing pages · Online stores" },
  { title: "Web applications", detail: "Purpose-built interfaces, workflows and integrations with agreed requirements.", icon: Layers, examples: "Dashboards · Workflows · Integrations" },
  { title: "Mobile applications", detail: "Scoped mobile experiences with a defined delivery target.", icon: Smartphone, examples: "Mobile interfaces · Device workflows · Scoped builds" },
  { title: "Technical services", detail: "Software improvements, testing, deployment documentation and optional maintenance.", icon: Wrench, examples: "Quality review · Deployment · Maintenance" },
];
const process = [
  { title: "Define", detail: "Talk through your idea, requirements and delivery terms. Agree on what success means before work starts.", icon: Compass },
  { title: "Build & validate", detail: "Develop the agreed solution, test it and review it against the defined scope.", icon: Code2 },
  { title: "Review & hand off", detail: "Review the result, document the deliverables and agree on the handoff and support.", icon: PackageCheck },
];
function EngineeringVisual() {
  return (
    <figure className="studio-visual relative m-0 min-w-0 overflow-hidden rounded-[1.75rem] border border-border" aria-label="Illustration of an idea becoming software">
      <svg className="studio-blueprint block w-full" viewBox="0 0 520 420" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="studio-grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" className="studio-grid-line" strokeWidth=".7" /></pattern>
          <radialGradient id="studio-halo"><stop className="studio-halo-stop" stopOpacity=".19"/><stop offset="1" className="studio-halo-stop" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="520" height="420" fill="url(#studio-grid)"/>
        <circle cx="260" cy="210" r="190" fill="url(#studio-halo)"/>
        <g className="studio-orbit" strokeWidth="1">
          <ellipse cx="260" cy="210" rx="178" ry="132" transform="rotate(-24 260 210)" strokeDasharray="4 8"/>
          <circle cx="260" cy="210" r="96"/><circle cx="260" cy="210" r="112" strokeDasharray="2 7"/>
        </g>
        <g className="studio-traces" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M122 99H176V160H214"/><path d="M306 160H349V95H401"/><path d="M122 321H180V260H214"/><path d="M306 260H349V321H401"/>
        </g>
        <g className="studio-traces studio-signal" strokeWidth="2.5" strokeLinecap="round">
          <path pathLength={100} d="M122 99H176V160H214"/><path pathLength={100} d="M306 160H349V95H401"/><path pathLength={100} d="M122 321H180V260H214"/><path pathLength={100} d="M306 260H349V321H401"/>
        </g>
        <g className="studio-node">
          <rect x="32" y="65" width="90" height="68" rx="13"/><rect x="401" y="61" width="87" height="68" rx="13"/>
          <rect x="32" y="287" width="90" height="68" rx="13"/><rect x="401" y="287" width="87" height="68" rx="13"/>
          <rect x="214" y="154" width="92" height="112" rx="18"/>
        </g>
        <g className="studio-symbol" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 83h54v31H50zM50 91h54M58 87h1M65 87h1"/>
          <path className="studio-royal-detail" d="M424 91l-7 5 7 5m22-10 7 5-7 5m-8-16-6 22"/>
          <rect x="65" y="297" width="25" height="43" rx="5"/><path d="M74 334h7"/>
          <path className="studio-gold-detail" d="M421 320l12 12 23-25"/>
          <path d="M234 180h33l-12 13h-21zm0 23h21l23 23h-21zm35-3 11-13h12l-19 23z" fill="currentColor" stroke="none"/>
          <path d="M234 241h52" opacity=".4"/>
        </g>
        <g className="studio-points" fill="currentColor"><circle cx="176" cy="99" r="3"/><circle cx="349" cy="95" r="3"/><circle cx="180" cy="321" r="3"/><circle cx="349" cy="321" r="3"/></g>
      </svg>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-xs text-muted-foreground"><span>Concept → engineered solution</span><span className="text-brand-text">Illustrative workflow</span><label className="studio-engineering-motion-control"><input type="checkbox" className="studio-engineering-pause studio-focus" /> Pause diagram animation</label></figcaption>
    </figure>
  );
}
export function StudioHome() {
  return (
    <div className="studio-home relative isolate min-h-dvh overflow-x-clip">
      <a href="#main-content" className="studio-skip">Skip to content</a>
      <div aria-hidden="true" className="studio-ambient pointer-events-none absolute inset-x-0 top-0 -z-10 h-[52rem]"/>
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 sm:px-12">
        <a href="https://ryzova.com" className="studio-focus flex items-center gap-3 text-lg font-bold"><BrandMark className="size-14 shrink-0" animated /> Ryzova Studio</a>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground sm:gap-x-8">
          <a className="studio-nav-link studio-focus" href="#services">Services</a>
          <a className="studio-nav-link studio-focus" href="#process">Process</a>
          <a className="studio-nav-link studio-focus" href="mailto:support@ryzova.com">Contact</a>
        </nav>
      </header>
      <div className="studio-brand-rule mx-auto max-w-6xl opacity-60" aria-hidden="true"/>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-6 sm:px-12">
        <section className="grid items-center gap-10 py-14 sm:py-24 lg:grid-cols-[1.12fr_1fr] lg:gap-12" aria-labelledby="hero-heading">
          <div className="studio-entrance">
            <p className="mb-5 text-xs font-semibold tracking-widest text-brand-text uppercase">Software engineering</p>
            <h1 id="hero-heading" className="text-[clamp(2.75rem,5.4vw,4.6rem)] leading-[1.12] font-extrabold tracking-tight">Your idea.<br /><span className="studio-hero-accent">Our engineering.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">Good ideas deserve great engineering. From a first website to a custom application, we help turn your requirements into something useful.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a className="studio-cta studio-focus inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground" href="mailto:support@ryzova.com">Discuss your idea <ArrowUpRight size={17} aria-hidden="true"/></a>
              <a className="studio-focus inline-flex items-center gap-2 rounded-lg border border-border px-5 py-3.5 text-sm font-semibold hover:border-brand-text" href="#services">Explore services <ArrowRight size={16} aria-hidden="true"/></a>
            </div>
          </div>
          <EngineeringVisual/>
        </section>
        <div className="flex flex-wrap gap-x-8 gap-y-3 border-y border-border py-5 text-sm text-muted-foreground" aria-label="Our approach">
          {["Clear requirements", "Focused engineering", "Professional delivery"].map(t=><span key={t} className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-brand-text" aria-hidden="true"/>{t}</span>)}
        </div>
        <section id="services" className="scroll-mt-8 py-16 sm:py-24" aria-labelledby="services-heading">
          <p className="text-xs font-semibold tracking-widest text-brand-text uppercase">Made around your needs</p>
          <h2 id="services-heading" className="mt-3 text-3xl font-bold sm:text-4xl">What we build</h2>
          <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">Start with the problem. We'll discuss the right scope, not force your idea into a template.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">{services.map(({title,detail,icon:Icon,examples},i)=><article key={title} className="studio-service rounded-2xl border border-border bg-card p-6 sm:p-8"><div className="flex items-center justify-between"><span className="studio-service-icon grid size-12 place-items-center rounded-xl bg-brand-soft text-brand-text"><Icon size={23} aria-hidden="true"/></span><span className="text-xs text-muted-foreground">0{i+1}</span></div><h3 className="mt-6 text-xl font-semibold">{title}</h3><p className="mt-3 leading-relaxed text-muted-foreground">{detail}</p><p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-brand-text">{examples}</p><a className="studio-focus mt-4 inline-flex items-center gap-2 rounded text-sm font-semibold hover:text-brand-text" href={"mailto:support@ryzova.com?subject="+encodeURIComponent("Studio project inquiry: "+title)}>Discuss {title.toLowerCase()} <ArrowRight size={15} aria-hidden="true"/></a></article>)}</div>
        </section>
        <section id="process" className="scroll-mt-8 border-t border-border py-16 sm:py-24" aria-labelledby="process-heading">
          <p className="text-xs font-semibold tracking-widest text-brand-text uppercase">From idea to handoff</p>
          <h2 id="process-heading" className="mt-3 text-3xl font-bold sm:text-4xl">How we work</h2>
          <ol className="studio-process mt-9 grid gap-6 sm:grid-cols-3">{process.map(({title,detail,icon:Icon},i)=><li key={title} className="relative min-w-0 rounded-2xl border border-border bg-card p-6"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-full bg-brand-soft text-brand-text"><Icon size={20} aria-hidden="true"/></span><span className="text-sm text-brand-text">0{i+1}</span></div><h3 className="mt-5 text-lg font-bold">{title}</h3><p className="mt-3 leading-relaxed text-muted-foreground">{detail}</p></li>)}</ol>
        </section>
        <section className="studio-contact mb-16 rounded-[1.75rem] border border-border p-7 sm:p-12" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-3xl font-bold sm:text-4xl">Have an idea? Tell us about it.</h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">You don't need all the technical answers to start a conversation. We'll discuss your requirements, feasibility and scope together.</p>
          <a className="studio-cta studio-focus mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground" href="mailto:support@ryzova.com">Start a conversation <ArrowUpRight size={17} aria-hidden="true"/></a>
          <p className="mt-6 text-sm text-muted-foreground">Studio 2.0 is in preparation. Online ordering and payments are not yet available.</p>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-7 text-sm text-muted-foreground sm:px-12"><span>Ryzova · <span className="studio-gold-detail">Rise over Horizon.</span></span><label className="studio-logo-motion-control cursor-pointer"><input type="checkbox" className="studio-logo-pause studio-focus" /> Pause logo animation</label><a className="studio-focus rounded hover:text-brand-text" href="https://ryzova.com">Explore Ryzova <ArrowUpRight className="inline" size={14} aria-hidden="true"/></a></footer>
    </div>
  );
}
