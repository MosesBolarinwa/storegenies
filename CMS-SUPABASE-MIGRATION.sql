-- Store Genies static-site CMS, private enquiry inbox, media bucket and moderation admin.
-- Safe to re-run: policies are dropped/re-created; tables are additive.
BEGIN;

CREATE TABLE IF NOT EXISTS public.site_admins (
  email text PRIMARY KEY CHECK (email = lower(btrim(email))),
  role text NOT NULL DEFAULT 'editor' CHECK (role IN ('super_admin', 'admin', 'editor')),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.site_admins (email, role)
VALUES ('storegenies.official@gmail.com', 'super_admin')
ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role;
ALTER TABLE public.site_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_admins FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_site_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users AS u
    JOIN public.site_admins AS a ON lower(u.email) = lower(a.email)
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND a.role IN ('super_admin', 'admin', 'editor')
  );
$$;
REVOKE ALL ON FUNCTION public.is_site_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_site_admin() TO authenticated;

CREATE TABLE IF NOT EXISTS public.site_content_fields (
  field_key text PRIMARY KEY,
  page_slug text NOT NULL,
  label text NOT NULL,
  field_type text NOT NULL CHECK (field_type IN ('text', 'textarea', 'url', 'image', 'alt', 'meta_title', 'meta_description')),
  value text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS site_content_fields_page_order_idx
  ON public.site_content_fields (page_slug, sort_order);
ALTER TABLE public.site_content_fields ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.site_content_fields TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_content_fields TO authenticated;
DROP POLICY IF EXISTS site_content_fields_public_read ON public.site_content_fields;
CREATE POLICY site_content_fields_public_read
  ON public.site_content_fields FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS site_content_fields_admin_write ON public.site_content_fields;
CREATE POLICY site_content_fields_admin_write
  ON public.site_content_fields FOR ALL TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());

CREATE TABLE IF NOT EXISTS public.site_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 80),
  initials text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  service text NOT NULL DEFAULT '',
  quote text NOT NULL CHECK (char_length(btrim(quote)) BETWEEN 10 AND 2500),
  rating smallint NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_published boolean NOT NULL DEFAULT false,
  homepage_featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.site_testimonials ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS site_testimonials_public_order_idx
  ON public.site_testimonials (is_published, sort_order);
ALTER TABLE public.site_testimonials ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.site_testimonials TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_testimonials TO authenticated;
DROP POLICY IF EXISTS site_testimonials_public_read ON public.site_testimonials;
CREATE POLICY site_testimonials_public_read
  ON public.site_testimonials FOR SELECT TO anon, authenticated USING (is_published = true);
DROP POLICY IF EXISTS site_testimonials_admin_manage ON public.site_testimonials;
CREATE POLICY site_testimonials_admin_manage
  ON public.site_testimonials FOR ALL TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());

-- Let the public renderer distinguish "CMS not initialized" from "all reviews unpublished"
-- without revealing any unpublished review content.
CREATE OR REPLACE FUNCTION public.site_testimonials_configured()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$ SELECT EXISTS (SELECT 1 FROM public.site_testimonials) $$;
REVOKE ALL ON FUNCTION public.site_testimonials_configured() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.site_testimonials_configured() TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.contact_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(email) <= 254 AND email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  platform text NOT NULL CHECK (char_length(btrim(platform)) BETWEEN 1 AND 80),
  goal text NOT NULL CHECK (char_length(btrim(goal)) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 4000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'closed', 'spam')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'website'
);
CREATE INDEX IF NOT EXISTS contact_enquiries_status_created_idx
  ON public.contact_enquiries (status, created_at DESC);
ALTER TABLE public.contact_enquiries ENABLE ROW LEVEL SECURITY;
GRANT INSERT (name, email, platform, goal, message) ON public.contact_enquiries TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_enquiries TO authenticated;
DROP POLICY IF EXISTS contact_enquiries_public_insert ON public.contact_enquiries;
CREATE POLICY contact_enquiries_public_insert
  ON public.contact_enquiries FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'new' AND source = 'website');
DROP POLICY IF EXISTS contact_enquiries_admin_select ON public.contact_enquiries;
CREATE POLICY contact_enquiries_admin_select
  ON public.contact_enquiries FOR SELECT TO authenticated USING (public.is_site_admin());
DROP POLICY IF EXISTS contact_enquiries_admin_update ON public.contact_enquiries;
CREATE POLICY contact_enquiries_admin_update
  ON public.contact_enquiries FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
DROP POLICY IF EXISTS contact_enquiries_admin_delete ON public.contact_enquiries;
CREATE POLICY contact_enquiries_admin_delete
  ON public.contact_enquiries FOR DELETE TO authenticated USING (public.is_site_admin());

-- Images are public to display on the site; writes require the allow-listed admin session.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('site-media', 'site-media', true, 8388608, ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS site_media_public_read ON storage.objects;
CREATE POLICY site_media_public_read ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'site-media');
DROP POLICY IF EXISTS site_media_admin_insert ON storage.objects;
CREATE POLICY site_media_admin_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'site-media' AND public.is_site_admin());
DROP POLICY IF EXISTS site_media_admin_update ON storage.objects;
CREATE POLICY site_media_admin_update ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'site-media' AND public.is_site_admin())
  WITH CHECK (bucket_id = 'site-media' AND public.is_site_admin());
DROP POLICY IF EXISTS site_media_admin_delete ON storage.objects;
CREATE POLICY site_media_admin_delete ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'site-media' AND public.is_site_admin());

-- Preserve the existing public moderation policies and add allow-listed admin review access.
GRANT SELECT, UPDATE ON public.community_posts, public.community_comments TO authenticated;
DROP POLICY IF EXISTS community_posts_admin_select ON public.community_posts;
CREATE POLICY community_posts_admin_select
  ON public.community_posts FOR SELECT TO authenticated USING (public.is_site_admin());
DROP POLICY IF EXISTS community_posts_admin_update ON public.community_posts;
CREATE POLICY community_posts_admin_update
  ON public.community_posts FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
DROP POLICY IF EXISTS community_comments_admin_select ON public.community_comments;
CREATE POLICY community_comments_admin_select
  ON public.community_comments FOR SELECT TO authenticated USING (public.is_site_admin());
DROP POLICY IF EXISTS community_comments_admin_update ON public.community_comments;
CREATE POLICY community_comments_admin_update
  ON public.community_comments FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());

COMMIT;
