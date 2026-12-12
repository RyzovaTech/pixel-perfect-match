import { createFileRoute } from "@tanstack/react-router";
import { BrandMark } from "@/components/studio/brand";
export const Route = createFileRoute("/")({
  component: StudioHome,
  head: () => ({ meta: [
    { title: "Ryzova Studio — Your idea. Our engineering." },
    { name: "description", content: "Software development, websites and applications by Ryzova Studio." },
  ] }),
});
const services = [
  { title:"Websites", detail:"Responsive landing pages, business websites and online stores." },
  { title:"Web applications", detail:"Purpose-built interfaces, workflows and integrations with agreed requirements." },
  { title:"Mobile applications", detail:"Scoped mobile experiences with a defined delivery target." },
  { title:"Technical services", detail:"Software improvements, testing, deployment documentation and optional maintenance." },
];
export function StudioHome() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6 py-8 sm:px-12">
      <header className="flex items-center justify-between gap-4">
        <a href="https://ryzova.com" className="flex items-center gap-3 text-lg font-bold"><BrandMark className="size-8" /> Ryzova Studio</a>
        <a className="text-sm text-muted-foreground underline-offset-4 hover:underline" href="mailto:support@ryzova.com">Contact</a>
      </header>
      <section className="py-20 sm:py-28">
        <p className="mb-5 text-sm font-semibold tracking-widest text-brand-text uppercase">Software engineering</p>
        <h1 className="max-w-4xl text-5xl leading-tight font-extrabold tracking-tight sm:text-7xl">Your idea.<br /><span className="text-brand-text">Our engineering.</span></h1>
        <p className="mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground">From a first website to a custom application. Clear requirements, focused engineering and professional delivery.</p>
        <a className="mt-8 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" href="mailto:support@ryzova.com">Discuss a project</a>
      </section>
      <section className="border-t border-border py-12" aria-labelledby="services">
        <h2 id="services" className="mb-6 text-3xl font-bold">What we build</h2>
        <div className="grid gap-4 sm:grid-cols-2">{services.map(s=><article key={s.title} className="rounded-xl border border-border bg-card p-6"><h3 className="text-xl font-semibold">{s.title}</h3><p className="mt-3 leading-relaxed text-muted-foreground">{s.detail}</p></article>)}</div>
      </section>
      <section className="border-t border-border py-12" aria-labelledby="process">
        <h2 id="process" className="mb-6 text-3xl font-bold">How we work</h2>
        <div className="grid gap-5 sm:grid-cols-3">{["Define the scope and delivery terms","Develop and validate the agreed solution","Review, document and hand off"].map((s,i)=><div key={s} className="rounded-xl border border-border p-5"><p className="text-sm text-brand-text">0{i+1}</p><p className="mt-3 font-semibold">{s}</p></div>)}</div>
        <p className="mt-8 text-sm text-muted-foreground">Studio 2.0 is in preparation. Online ordering and payments are not yet available.</p>
      </section>
      <footer className="border-t border-border pt-6 text-sm text-muted-foreground">Ryzova · Rise over Horizon.</footer>
    </main>
  );
}
