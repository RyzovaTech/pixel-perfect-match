import { writeFile } from "node:fs/promises";
import { calculateBundleFingerprint } from "../policy.mjs";

const files = [
  {
    name: "index.html",
    content: '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'none\'"></head><body><main><h1>Ryzova Studio Demo</h1><p>One static site checked in a network-denied microVM.</p></main></body></html>',
  },
  { name: "README.md", content: "Temporary sample for local staff validation. Not a customer project." },
];

const job = {
  mode: "static_site",
  files,
  expectedBundleSha256: calculateBundleFingerprint(files).bundleSha256,
};
await writeFile(new URL("./demo.job.json", import.meta.url), JSON.stringify(job, null, 2));
process.stdout.write("Created studio-worker/examples/demo.job.json; safe sample data only.\n");
