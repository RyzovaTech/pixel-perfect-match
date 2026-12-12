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
  const css=readFileSync("src/styles.css","utf8").split("/* ST2.UI")[1]!;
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
