import { chromium } from "/home/user/store-genies/node_modules/playwright/index.mjs";
import fs from "node:fs/promises";

const stores = [
  ["https://www.etsy.com/shop/PlannerKate1", "etsy-plannerkate.jpg"],
  ["https://www.etsy.com/shop/Beadboat1", "etsy-beadboat.jpg"],
  ["https://www.tentree.com/", "shopify-tentree.jpg"],
  ["https://www.adoredvintage.com/", "shopify-adored-vintage.jpg"],
  ["https://maguireshoes.com/", "shopify-maguire.jpg"],
  ["https://artisaire.com/", "shopify-artisaire.jpg"],
  ["https://www.terrebleu.ca/", "shopify-terrebleu.jpg"],
  ["https://suta.in/", "shopify-suta.jpg"],
];

await fs.mkdir("assets/portfolio", { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];

for (const [url, filename] of stores) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    locale: "en-US",
  });
  const page = await context.newPage();
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 40000 });
    await page.waitForTimeout(4500);
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `assets/portfolio/${filename}`, type: "jpeg", quality: 86 });
    results.push({ url, filename, status: response?.status(), title: await page.title(), ok: true });
  } catch (error) {
    results.push({ url, filename, ok: false, error: error.message });
  }
  await context.close();
}

console.log(JSON.stringify(results, null, 2));
await browser.close();
