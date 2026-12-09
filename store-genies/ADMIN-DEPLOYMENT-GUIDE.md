# Store Genies Admin CMS — deployment & first-use guide

This package updates the existing static website, not the separate Next.js application. It is prepared for the existing GitHub-to-Vercel workflow.

## What is built

- A protected `/admin` sign-in and dashboard for the allow-listed email `storegenies.official@gmail.com`.
- A favicon derived from your supplied Store Genies wordmark: a standalone `G` monogram in the site's violet/lime palette, with PNG sizes, a multi-size `.ico`, and an Apple touch icon linked across all site pages and the admin screen.
- A structured page editor for the nine existing public pages, including SEO title/description, text, links, image URLs, image alt text, and image upload.
- Testimonials management with drafts, publication controls, order, and homepage featuring. The current 12 public review cards are the initial defaults; they are not Community content.
- Community post/comment moderation. New activity remains hidden until you approve it; no posts or comments have been seeded.
- A private contact-enquiry inbox, while retaining the current FormSubmit email notification to `storegenies.official@gmail.com`.
- Supabase Row Level Security (RLS) for admin-only reads/writes of enquiries and pending Community activity. Public visitors can read only approved Community content and published testimonials.
- `cleanUrls` remains enabled; `/admin` maps to `admin.html`.

## Supabase configuration and CMS status

The additive SQL migration has **already been applied** to Supabase project `bgehnhyibyyhyeblidje` as migration `store_genies_cms_admin` (version `20261205004427`). Its tables, RLS policies, admin allow-list row, and public `site-media` bucket were verified. The SQL is included as `CMS-SUPABASE-MIGRATION.sql` for audit/recovery; do not re-run it on production as a separate deployment step.

The database allow-list contains `storegenies.official@gmail.com` with the `super_admin` role. The initial Auth user for this email has been invited, email-confirmed, and successfully signed in. No password or verification code was shared. The redirect allow-list contains `https://storegenies.vercel.app/admin`.

The project-wide **Site URL** remains `http://localhost:3000` because this Supabase project may also be used by the separate app. The admin sign-in button sends an explicit redirect to the current `/admin` URL. A Dashboard-issued invitation may instead fall back to the Site URL; if an invite lands on localhost or expires, do not reuse that link. After the invited user exists, open `https://storegenies.vercel.app/admin` and request a fresh secure sign-in link. Keep the Supabase secret/service-role key out of the static website.

The CMS content tables currently have **zero** field and testimonial rows by design; first-run defaults have not yet been imported. The current package fixes an editor count query that previously requested `id` from `site_content_fields`, whose primary key is `field_key`. After you deploy this package, the editor should show **Load missing site defaults** instead of the schema warning. Do not rerun the migration or insert the defaults manually; use the authenticated editor button so existing records are preserved.

The existing Supabase project has email Auth enabled, auto-confirm disabled, and general sign-ups enabled for its other use. Those project-wide settings were **not changed** by this work.

## GitHub Desktop → Vercel update

Target the existing repository `MosesBolarinwa/storegenies`, production branch `main`, and Vercel project `storegenies` (`storegenies.vercel.app`, root directory `store-genies`). Do not use the separate `storegenies-` Vercel project or the Next.js app.

1. Download and extract `storegenies-admin-cms-update.zip` into a safe temporary folder.
2. In GitHub Desktop, open the existing `MosesBolarinwa/storegenies` repository and confirm you are on `main`. Make a local backup if desired.
3. At the repository root, **delete the existing `store-genies/` directory completely**. Do not merge the new contents into it; replacing avoids stale prototype files.
4. Copy the package's new `store-genies/` directory into the repository root. Copy the package's `ADMIN-DEPLOYMENT-GUIDE.md` and `CMS-SUPABASE-MIGRATION.sql` to the repository root as well if you want the operational notes and SQL retained in Git.
5. Review the GitHub Desktop changes. The static site lives under `store-genies/`; the top-level guide/SQL are reference files and are outside Vercel's configured root.
6. Commit with a message such as `Add protected Store Genies admin CMS`, then **Push origin**. Vercel should build from the existing connected production branch. Do not change the Vercel project or root directory.
7. Wait for the `storegenies` deployment to report **Ready**, then open `https://storegenies.vercel.app/admin`.

No GitHub push or Vercel deployment has been performed by this package build. The production website remains unchanged until you push the update.

## First admin session and content setup

1. Sign in at `/admin` using the invited email link, or a password set for that Auth account.
2. To create or change a password while signed in, use **Set / change password** in the dashboard top bar. Choose a unique password of at least 12 characters and confirm it. The password is sent directly to Supabase over HTTPS and is not stored in the dashboard.
3. Open **Site editor**. On first use, choose **Load missing site defaults**. This imports 1,333 structured fields and the 12 existing testimonials in small, retry-safe batches. Existing CMS values are preserved; it does not create Community posts/comments or contact enquiries.
4. Edit fields using the page selector and search. Save changes; text is inserted as text, and image/URL values are validated before they are applied publicly. Images uploaded in the editor are limited to JPEG, PNG, WebP, and GIF up to 8 MB.
5. Open **Testimonials** to edit existing reviews, add genuine reviews, set a review to draft, or choose up to three homepage features. Unpublished testimonials are not exposed to visitors.
6. Open **Community moderation** to review real pending posts/comments. Approving changes their status to `published`; rejecting leaves them stored but hidden. Marlene John's post was already manually published by the site owner and is not part of any seed content.
7. Submit a test enquiry on `/contact` only after deployment. Confirm it appears in **Enquiries** and that FormSubmit still sends the email notification. The form saves first; if the database write fails, it does not proceed to the email handoff and asks the visitor to try again or email directly.

## Safety notes

- Contact enquiry names, email addresses and messages are private to verified, allow-listed admins through RLS. Public visitors can submit but cannot read them.
- Community authors' emails remain private; only admins can review pending content. Only approved posts/comments appear on the public Community page.
- The media bucket is public-read because uploaded images are displayed on the website; uploads/changes require the admin session.
- The SQL migration is additive and does not alter the existing forum rows. The CMS defaults import is separate and runs only from the authenticated admin UI.
- Reverting the GitHub commit restores the previous static site; the additive Supabase schema can remain in place without changing the old site.
