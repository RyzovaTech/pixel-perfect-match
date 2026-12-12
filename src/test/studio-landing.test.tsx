import { describe,it,expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StudioHome } from "@/routes/index";
import { readFileSync } from "node:fs";
function page(){
 const doc=new DOMParser().parseFromString(renderToStaticMarkup(<StudioHome/>),"text/html");
 return doc;
}
describe("ST2.UI public experience",()=>{
 it("keeps logo, semantic content and service contact paths available without hydration",()=>{
  const doc=page();
  expect(doc.querySelector("h1")?.textContent).toBe("Your idea.Our engineering.");
  expect(doc.querySelectorAll("main section article")).toHaveLength(4);
  expect(doc.querySelectorAll("#process ol li")).toHaveLength(3);
  expect(doc.querySelector('nav a[href="#services"]')).not.toBeNull();
  expect(doc.querySelector('nav a[href="#process"]')).not.toBeNull();
  expect(doc.querySelector('a[href="#main-content"]')).not.toBeNull();
  expect(doc.querySelectorAll('article a[href^="mailto:support@ryzova.com?subject="]')).toHaveLength(4);
  expect(doc.querySelector("figure figcaption")?.textContent).toContain("Illustrative workflow");
 });
 it("does not advertise seller access, wholesale rates, or active online ordering",()=>{
  const doc=page();
  expect(doc.querySelector('a[href^="/seller"]')).toBeNull();
  expect(doc.querySelector("form")).toBeNull();
  expect(doc.body.textContent).not.toContain("$250");
  expect(doc.body.textContent).toContain("Online ordering and payments are not yet available.");
 });
 it("scopes motion, respects reduced motion and keeps content visible",()=>{
  const css=readFileSync("src/styles.css","utf8").split("/* ST2.UI — scoped public presentation.")[1]!;
  expect(css).toContain("prefers-reduced-motion: no-preference");
  expect(css).toContain("prefers-reduced-motion: reduce");
  expect(css).toContain("animation: none !important");
  expect(css).not.toContain("infinite");
  expect(css).not.toMatch(/opacity:\s*0\s*[;}]/);
 });
});

describe("ST2.UI.2 corporate identity",()=>{
 it("keeps corporate palette tokens and three-color visual roles",()=>{
  const css=readFileSync("src/styles.css","utf8");
  expect(css).toContain("--emerald: oklch(0.72 0.17 160)");
  expect(css).toContain("--royal: oklch(0.6 0.2 265)");
  expect(css).toContain("--gold: oklch(0.8 0.14 85)");
  expect(css).toContain("--primary: oklch(0.64 0.17 160)");
  expect(css).toContain('--font-sans: "Manrope"');
  const doc=page();
  expect(doc.querySelector("h1 .studio-hero-accent")).not.toBeNull();
  expect(doc.querySelector("svg .studio-royal-detail")).not.toBeNull();
  expect(doc.querySelector("svg .studio-gold-detail")).not.toBeNull();
  expect(doc.querySelector("footer .studio-gold-detail")).not.toBeNull();
 });
});

describe("ST2.UI.3 corporate mark",()=>{
 it("preserves the exact mark geometry and sets three static colours in phase A",()=>{
  const doc=page();
  const mark=doc.querySelector("header svg.studio-brand-mark--animated");
  expect(mark?.getAttribute("viewBox")).toBe("0 0 32 32");
  expect(mark?.classList.contains("size-14")).toBe(true);
  expect(mark?.classList.contains("shrink-0")).toBe(true);
  expect(mark?.getAttribute("aria-hidden")).toBe("true");
  expect(Array.from(mark?.querySelectorAll("path")??[]).map(p=>p.getAttribute("d"))).toEqual(["M5 6h14l-5 6H5V6Z","M5 16h9l10 10h-9L5 16Z","M19 14l5-6h5l-8 10-2-4Z"]);
  expect(Array.from(mark?.querySelectorAll("path")??[]).map(p=>p.getAttribute("fill"))).toEqual(["#00c47f","#4475f6","#e7b643"]);
  expect(doc.querySelector("header a")?.textContent?.trim()).toBe("Ryzova Studio");
  const pause=doc.querySelector("label .studio-logo-pause");
  expect(pause?.getAttribute("type")).toBe("checkbox");
  expect(pause?.parentElement?.textContent).toContain("Pause logo animation");
 });
 it("uses the agreed complete nine-second colour cycle, with a pause and reduced-motion fallback",()=>{
  const css=readFileSync("src/styles.css","utf8").split("/* ST2.UI.3")[1]!.split("/* ST2.UI —")[0]!;
  expect(css).toContain("--phase-a: var(--emerald); --phase-b: var(--royal); --phase-c: var(--gold)");
  expect(css).toContain("--phase-a: var(--royal); --phase-b: var(--gold); --phase-c: var(--emerald)");
  expect(css).toContain("--phase-a: var(--gold); --phase-b: var(--emerald); --phase-c: var(--royal)");
  expect(css).toContain("studio-logo-colour-cycle 9s linear infinite");
  expect(css).toContain("100% { fill: var(--phase-a); }");
  expect(css).toContain(":has(.studio-logo-pause:checked)");
  expect(css).toContain("prefers-reduced-motion: reduce");
  expect(css).not.toMatch(/transform:|opacity:|filter:/);
 });
 it.each(["studio-icon.svg","studio-maskable.svg"])("keeps %s static with the same geometry and palette",name=>{
  const doc=new DOMParser().parseFromString(readFileSync("public/"+name,"utf8"),"image/svg+xml");
  expect(Array.from(doc.querySelectorAll("path")).map(p=>p.getAttribute("d"))).toEqual(["M5 6h14l-5 6H5V6Z","M5 16h9l10 10h-9L5 16Z","M19 14l5-6h5l-8 10-2-4Z"]);
  expect(Array.from(doc.querySelectorAll("path")).map(p=>p.getAttribute("fill"))).toEqual(["#00c47f","#4475f6","#e7b643"]);
  expect(doc.querySelector("animate,animateTransform,script")).toBeNull();
 });
});

describe("ST2.UI.5 continuous engineering illustration",()=>{
 it("normalizes all four signal paths and provides an independent native pause control",()=>{
  const doc=page();
  const figure=doc.querySelector("figure.studio-visual");
  const signals=Array.from(figure?.querySelectorAll(".studio-signal path")??[]);
  expect(signals).toHaveLength(4);
  expect(signals.every(p=>p.getAttribute("pathLength")==="100")).toBe(true);
  const control=figure?.querySelector("label .studio-engineering-pause");
  expect(control?.getAttribute("type")).toBe("checkbox");
  expect(control?.parentElement?.textContent).toContain("Pause diagram animation");
  expect(doc.querySelector(".studio-logo-pause")).not.toBeNull();
 });
 it("keeps the diagram signal looping seamlessly with static fallbacks",()=>{
  const all=readFileSync("src/styles.css","utf8");
  const css=all.split("/* ST2.UI.5")[1]!.split("/* ST2.UI.3")[0]!;
  expect(css).toContain("stroke-dasharray: 14 86");
  expect(css).toContain("studio-engineering-flow 2.8s linear infinite");
  expect(css).toContain("to { stroke-dashoffset: -100; }");
  expect(css).toContain(":has(.studio-engineering-pause:checked)");
  expect(css).toContain("prefers-reduced-motion: no-preference");
  expect(css).toContain("prefers-reduced-motion: reduce");
  expect(css).toContain("animation: none !important");
  expect(all).not.toContain("studio-flow 2s linear 2");
 });
});
