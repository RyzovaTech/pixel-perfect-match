import { describe, expect, test } from "bun:test";
import { buildStudioSite, normalizeStudioBuild, renderStaticWebsite } from "../api/_studio-engine";
import { zipStudioFiles } from "../src/lib/studio-zip";

const sample = {
  offerId: "landing",
  projectName: "Example Coffee",
  goal: "Introduce our neighborhood coffee shop and tell visitors how to contact us.",
  audience: "Local coffee lovers",
  sections: "Coffee, Our story, Visit",
  suppliedContent: "Freshly roasted coffee served with care.",
  primaryAction: "Explore our café",
  visualStyle: "Minimal & clean",
};

describe("Studio Phase 3 safe static build", () => {
  test("accepts scoped website requests and rejects non-site packages", () => {
    expect(normalizeStudioBuild(sample).offerId).toBe("landing");
    expect(() => normalizeStudioBuild({ ...sample, offerId: "saas-prototype" })).toThrow();
    expect(() => normalizeStudioBuild({ ...sample, offerId: "small-fix" })).toThrow();
    expect(() => normalizeStudioBuild({ ...sample, goal: "Short" })).toThrow();
  });

  test("rejects credential patterns in customer input", () => {
    expect(() => normalizeStudioBuild({ ...sample, goal: "This is my token sk-testtoken01234567890123" })).toThrow();
  });

  test("escapes untrusted markup in a generated preview", async () => {
    const sanitized = normalizeStudioBuild({ ...sample, projectName: "<script>alert(1)</script> Coffee" });
    const artifact = await buildStudioSite(sanitized);
    expect(artifact.kind).toBe("static_website");
    expect(artifact.mode).toBe("template"); // CI runs without a model key.
    expect(artifact.validation.every((check) => check.passed)).toBe(true);
    const html = artifact.files.find((file) => file.name === "index.html")!.content;
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain('script-src \'none\'');
    expect(html).toContain('name="viewport"');
  });

  test("ZIP archive includes local headers and an end-of-central-directory record", async () => {
    const artifact = await buildStudioSite(normalizeStudioBuild(sample));
    const zip = zipStudioFiles(artifact.files);
    expect(zip.type).toBe("application/zip");
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(bytes.length - 12, true)).toBe(artifact.files.length);
    expect(bytes.length).toBeGreaterThan(800);
  });

  test("package-driven static bundles obey the page limits", async () => {
    const packages = [
      { id: "landing", count: 1 },
      { id: "website", count: 3 },
      { id: "portfolio", count: 3 },
      { id: "business-website", count: 4 },
      { id: "advanced-website", count: 4 },
    ];
    for (const entry of packages) {
      const artifact = await buildStudioSite(normalizeStudioBuild({ ...sample, offerId: entry.id }));
      expect(artifact.files.filter((file) => file.name.endsWith(".html")).length).toBe(entry.count);
      expect(artifact.validation.every((check) => check.passed)).toBe(true);
    }
  });

  test("ZIP export rejects traversal filenames", () => {
    expect(() => zipStudioFiles([{ name: "../secrets.txt", content: "no" }])).toThrow();
  });
});
