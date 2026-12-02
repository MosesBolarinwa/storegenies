import { chromium } from "/home/user/store-genies/node_modules/playwright/index.mjs";

const pages = [
  "index.html",
  "services.html",
  "portfolio.html",
  "team.html",
  "reviews.html",
  "about.html",
  "community.html",
  "faq.html",
  "contact.html",
  "dashboard-client.html",
  "dashboard-admin.html",
];
const baseURL = process.env.BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
const results = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (response) => {
  if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
});

for (const name of pages) {
  const response = await page.goto(`${baseURL}/${name}`, { waitUntil: "networkidle" });
  const brokenImages = await page.locator("img").evaluateAll((images) => images.filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.getAttribute("src")));
  const holidayLogos = await page.locator(".wordmark").evaluateAll((logos) => logos.map((logo) => {
    const cap = getComputedStyle(logo, "::before");
    return cap.content !== "none" && cap.backgroundImage.includes("store-genies-santa-cap-web.png") && parseFloat(cap.width) >= 35;
  }));
  results.push({
    page: name,
    status: response?.status(),
    title: await page.title(),
    brokenImages,
    holidayLogos: { passed: holidayLogos.length > 0 && holidayLogos.every(Boolean), count: holidayLogos.length },
  });
}

await page.goto(`${baseURL}/faq.html`, { waitUntil: "networkidle" });
await page.locator(".faq-q").first().click();
results.push({ interaction: "FAQ accordion", passed: await page.locator(".faq-item.open").count() === 1 });

await page.goto(`${baseURL}/contact.html`, { waitUntil: "networkidle" });
await page.locator("#name").fill("Preview Seller");
await page.locator("#email").fill("seller@example.com");
await page.locator("#platform").selectOption({ label: "Shopify" });
await page.locator("#goal").selectOption({ label: "Launch a new store" });
await page.locator("#consultForm button[type=submit]").click();
results.push({ interaction: "Contact prototype confirmation", passed: await page.locator("#formSuccess").isVisible() });
results.push({ interaction: "Direct email card", passed: await page.locator('.contact-direct a[href="mailto:storegenies.official@gmail.com"]').isVisible() });

await page.goto(`${baseURL}/reviews.html`, { waitUntil: "networkidle" });
results.push({ interaction: "12 seller reviews", passed: await page.locator(".rev-grid .rev-card").count() === 12 });
results.push({ interaction: "500+ review summary", passed: await page.locator(".rating-summary .rs-card b").first().textContent() === "500+" });
results.push({ interaction: "Review submission email", passed: await page.locator('a[href^="mailto:storegenies.official@gmail.com?subject="]').isVisible() });
const reviewQuotes = await page.locator(".rev-grid blockquote").evaluateAll((quotes) => quotes.map((quote) => quote.textContent.trim().length > 80));
results.push({ interaction: "12 detailed review quotes", passed: reviewQuotes.length === 12 && reviewQuotes.every(Boolean) });
results.push({ interaction: "Review collection note removed", passed: await page.getByText("Reviews are being collected.", { exact: false }).count() === 0 });

await page.goto(`${baseURL}/`, { waitUntil: "networkidle" });
const platformMarks = await page.locator(".platform-logo img").evaluateAll((images) => images.map((image) => getComputedStyle(image).filter === "none" && image.complete && image.naturalWidth > 0));
results.push({ interaction: "Original-color platform marks", passed: platformMarks.length === 16 && platformMarks.every(Boolean) });
const heroCutout = await page.locator('.hero-visual > img[src="assets/hero-specialists.webp"]').evaluate((image) => image.complete && image.naturalWidth > 0 && getComputedStyle(image).maskImage.includes("linear-gradient"));
results.push({ interaction: "Transparent cutout hero", passed: heroCutout });
const violet = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--violet").trim());
results.push({ interaction: "Purple-blue palette", passed: violet === "#6745e8" });
results.push({ interaction: "3 homepage featured reviews", passed: await page.locator(".reviews .rev-card").count() === 3 });
results.push({ interaction: "Footer email link", passed: await page.locator('.foot-email[href="mailto:storegenies.official@gmail.com"]').count() === 1 });
results.push({ interaction: "Homepage editorial notes removed", passed: await page.locator("main .portfolio-disclosure, main .team-disclosure").count() === 0 });

await page.goto(`${baseURL}/portfolio.html`, { waitUntil: "networkidle" });
results.push({ interaction: "12 portfolio stores", passed: await page.locator(".work-grid .store-card").count() === 12 });
results.push({ interaction: "Portfolio editorial note removed", passed: await page.locator("main .portfolio-disclosure").count() === 0 });
await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 500) {
    scrollTo(0, y);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  scrollTo(0, 0);
});
await page.waitForTimeout(400);
const storeImages = await page.locator(".work-grid .store-shot").evaluateAll((images) => images.map((image) => image.complete && image.naturalWidth > 0));
results.push({ interaction: "12 storefront images loaded", passed: storeImages.length === 12 && storeImages.every(Boolean) });

await page.goto(`${baseURL}/team.html`, { waitUntil: "networkidle" });
results.push({ interaction: "10 team members", passed: await page.locator('.team-group:not([aria-hidden="true"]) .team-member').count() === 10 });
results.push({ interaction: "Seamless carousel duplicate", passed: await page.locator('.team-group[aria-hidden="true"] .team-member').count() === 10 });
const finley = await page.locator('.team-group:not([aria-hidden="true"]) .team-member').nth(2);
results.push({ interaction: "Finley Turner in Etsy department", passed: await finley.locator("h3").textContent() === "Finley Turner" && await finley.locator("p").textContent() === "Etsy Marketplace Specialist" && await finley.locator("img").evaluate((image) => image.complete && image.naturalWidth >= 640) });
const moses = await page.locator('.team-group:not([aria-hidden="true"]) .team-member').nth(4);
results.push({ interaction: "Moses Bolarinwa in Shopify department", passed: await moses.locator("h3").textContent() === "Moses Bolarinwa" && await moses.locator("p").textContent() === "Shopify Store Specialist" && await moses.locator("img").evaluate((image) => image.complete && image.naturalWidth >= 640) });
results.push({ interaction: "Team placeholder notes removed", passed: await page.locator("main .team-disclosure, main .profile-needed, main .slot-tag").count() === 0 });
await page.locator(".team-carousel").scrollIntoViewIfNeeded();
await page.mouse.move(0, 0);
await page.waitForTimeout(500);
const teamImages = await page.locator('.team-group:not([aria-hidden="true"]) .team-member-photo').evaluateAll((images) => images.map((image) => image.complete && image.naturalWidth > 0));
results.push({ interaction: "10 team portraits loaded", passed: teamImages.length === 10 && teamImages.every(Boolean) });
const glassLabels = await page.locator('.team-group:not([aria-hidden="true"]) .team-member-info').evaluateAll((labels) => labels.map((label) => getComputedStyle(label).backdropFilter.includes("blur") && getComputedStyle(label).position === "absolute"));
results.push({ interaction: "Glassmorphism team labels", passed: glassLabels.length === 10 && glassLabels.every(Boolean) });
const firstTransform = await page.locator(".team-track").evaluate((track) => track.style.transform);
await page.waitForTimeout(300);
const secondTransform = await page.locator(".team-track").evaluate((track) => track.style.transform);
results.push({ interaction: "Team carousel animation", passed: await page.locator(".team-carousel").getAttribute("data-motion") === "running" && firstTransform !== secondTransform });
const curvedLayout = await page.locator(".team-member").evaluateAll((cards) => {
  const visible = cards.map((card) => ({ card, rect: card.getBoundingClientRect() })).filter(({ rect }) => rect.right > 0 && rect.left < innerWidth);
  const tops = visible.map(({ rect }) => rect.top);
  return visible.length >= 3 && Math.max(...tops) - Math.min(...tops) > 25 && document.querySelectorAll(".team-member.is-center").length === 1;
});
results.push({ interaction: "Curved raised-center team layout", passed: curvedLayout });
await page.locator("#teamMotion").click();
const pausedTransform = await page.locator(".team-track").evaluate((track) => track.style.transform);
await page.waitForTimeout(250);
results.push({ interaction: "Team carousel pause control", passed: await page.locator(".team-carousel.paused").count() === 1 && await page.locator("#teamMotion").getAttribute("aria-pressed") === "true" && await page.locator(".team-carousel").getAttribute("data-motion") === "paused" && await page.locator(".team-track").evaluate((track) => track.style.transform) === pausedTransform });

await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${baseURL}/`, { waitUntil: "networkidle" });
await page.locator("#burger").click();
results.push({ interaction: "Mobile navigation", passed: await page.locator("#navLinks.open").isVisible() });
results.push({ interaction: "No mobile horizontal overflow", passed: await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) });
for (const name of ["portfolio.html", "team.html", "reviews.html", "contact.html"]) {
  await page.goto(`${baseURL}/${name}`, { waitUntil: "networkidle" });
  results.push({ interaction: `No mobile horizontal overflow — ${name}`, passed: await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) });
}
await page.emulateMedia({ reducedMotion: "reduce" });
await page.goto(`${baseURL}/team.html`, { waitUntil: "networkidle" });
const reducedMotion = await page.locator(".team-carousel").getAttribute("data-motion") === "reduced" && await page.locator(".team-track").evaluate((track) => getComputedStyle(track).transform === "none") && await page.locator('.team-group[aria-hidden="true"]').evaluate((group) => getComputedStyle(group).display === "none");
results.push({ interaction: "Reduced-motion carousel fallback", passed: reducedMotion });

console.log(JSON.stringify({ results, errors }, null, 2));
await browser.close();
if (errors.length || results.some((result) => result.status && result.status !== 200 || result.brokenImages?.length || result.holidayLogos?.passed === false || result.passed === false)) process.exitCode = 1;
