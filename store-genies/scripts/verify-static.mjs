import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pages = fs.readdirSync(root).filter((file) => file.endsWith(".html"));
const missing = [];
const assetPattern = /(?:src|href)=["']([^"']+)["']/g;

for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  for (const match of html.matchAll(assetPattern)) {
    const reference = match[1];
    if (!reference.startsWith("assets/")) continue;
    if (!fs.existsSync(path.join(root, reference))) missing.push(`${page}: ${reference}`);
  }
}

if (pages.length !== 11) {
  console.error(`Expected 11 HTML documents, found ${pages.length}.`);
  process.exitCode = 1;
}
if (missing.length) {
  console.error("Missing local assets:\n" + missing.join("\n"));
  process.exitCode = 1;
}
if (!process.exitCode) {
  console.log(`Static verification passed: ${pages.length} pages and every referenced local asset is present.`);
}
