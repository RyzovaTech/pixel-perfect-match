import { createFileRoute } from "@tanstack/react-router";
import { BrandMark } from "@/components/studio/brand";

export const Route = createFileRoute("/")({
  component: StudioHome,
  head: () => ({ meta: [
    { title: "Ryzova Studio — Your business. Our engineering." },
    { name: "description", content: "White-label software development by Ryzova. Studio 2.0 is in preparation." },
  ] }),
});

export function StudioHome() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6 py-8 sm:px-12">
      <header className="flex items-center justify-between gap-4">
        <a href="https://ryzova.com" className="flex items-center gap-3 text-lg font-bold">
          <BrandMark className="size-8" /> Ryzova Studio
        </a>
        <a className="text-sm text-muted-foreground underline-offset-4 hover:underline" href="mailto:support@ryzova.com">Contact</a>
      </header>
      <section className="flex flex-1 flex-col justify-center py-24">
        <p className="mb-5 text-sm font-semibold tracking-widest text-brand-text uppercase">White-label development</p>
        <h1 className="max-w-4xl text-5xl leading-tight font-extrabold tracking-tight sm:text-7xl">Your business.<br /><span className="text-brand-text">Our engineering.</span></h1>
        <p className="mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground">Software engineering for independent businesses. Studio 2.0 is preparing its reseller service, with defined project scopes and professional delivery.</p>
        <p className="mt-8 max-w-xl rounded-xl border border-border p-4 text-sm text-muted-foreground">Currently in preparation. New orders, online payments and reseller enrollment are not available yet.</p>
      </section>
      <footer className="border-t border-border pt-6 text-sm text-muted-foreground">Ryzova · Rise over Horizon.</footer>
    </main>
  );
}
