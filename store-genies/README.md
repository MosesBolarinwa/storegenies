# Store Genies — Reference Clone

A self-contained static reproduction of the approved Store Genies reference at `https://storegenies.vercel.app/`.

The earlier custom Next.js concept remains preserved separately at `/home/user/store-genies`.

## Pages

The clone contains 11 HTML documents served across 12 reference URLs: the homepage at both `/` and `index.html`, plus services, portfolio, team, reviews, about, community, FAQ, contact, client dashboard, and admin dashboard.

## Restored assets

The reference deployment returned 404 for all 17 of its image assets. This clone restores them:

- Genuine startup-team photograph by [Ngital on Unsplash](https://unsplash.com/photos/six-colleagues-collaborating-around-a-conference-table-with-laptops-RdEFWm0N84o), used under the Unsplash License, replacing the earlier generated collaboration artwork
- Generated three-specialist hero artwork with a locally processed transparent cutout and bottom fade
- Ten team portraits, including sharpened user-supplied Finley Turner and Moses Bolarinwa portraits, presented in a seamless curved carousel with a raised color-highlighted center card, glassmorphism labels, and pause/reduced-motion controls; Moses uses a cleanly removed background
- Transparent plush Santa-cap artwork, based on the supplied holiday logo reference and applied to all 20 header, footer, and dashboard wordmarks
- Original-color platform marks and icons on white tiles
- Two cited Etsy reference screenshots from the Printify research article
- Six live public Shopify storefront captures and four cited Shopify article reference images, all with research links

The portfolio contains 12 independent storefronts. It remains positioned as **Store Inspiration**, with live-store and research-source links rather than large editorial disclosure boxes.

The reviews page uses the requested **500+ overall reviews** structure, with 12 detailed featured entries and three homepage features. The 5.0 figure is explicitly labeled as the average of the featured entries, not the wider collection. Review submissions use the public email address. Entries do not use unverified Fiverr badges or sales-performance claims and are ready for replacement through a future admin content workflow.

The public contact email is `storegenies.official@gmail.com`, linked on the contact page and in all nine public footers.

## Run

```bash
npm install
npm run dev
```

Open the Arena live preview on port 3000.

## Verify

```bash
npm test
node scripts/browser-check.mjs
```

The static verification checks that all 11 HTML documents exist and every referenced local asset is present. With the preview server running, the browser suite also checks the holiday logos, original-color platform marks, 12 storefronts and images, ten team portraits, curved-layout and animation behavior, removed editorial notes, core interactions, and mobile overflow.

## Production notes

The reference forms and dashboards are prototypes. Contact submissions are not delivered, dashboard records are not live accounts, and Fiverr orders are not automatically synchronized. Those limitations remain honestly labeled in the cloned content and require a backend before a production launch.
