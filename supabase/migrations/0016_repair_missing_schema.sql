-- Adds what the live database was found to be missing (parts of 0013 and the
-- incident migration, plus deleted_at). Additive and safe to run more than once.
BEGIN;

CREATE TABLE IF NOT EXISTS public.parental_consents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id        uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  parent_user_id   uuid NOT NULL,
  consent_method   text NOT NULL,          -- 'terms_acceptance' | 'stripe_billing'
  policy_version   text NOT NULL,          -- e.g. '2026-11'
  ip_hash          text,
  consented_at     timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS parental_consents_family_version
  ON public.parental_consents (family_id, policy_version);

ALTER TABLE public.parental_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parental_consents FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'parental_consents' AND policyname = 'parental_consents_select'
  ) THEN
    CREATE POLICY "parental_consents_select"
      ON public.parental_consents FOR SELECT
      USING (family_id = public.my_family_id());
  END IF;
END $$;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.parental_consents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.parental_consents TO authenticated;
GRANT ALL ON TABLE public.parental_consents TO service_role;

ALTER TABLE public.families
  ADD COLUMN IF NOT EXISTS consent_recorded boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.incident_fingerprints (
  fingerprint       text        PRIMARY KEY,
  last_alerted_at   timestamptz NOT NULL DEFAULT now(),
  alert_count       integer     NOT NULL DEFAULT 1
);

ALTER TABLE public.incident_fingerprints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.incident_fingerprints FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.incident_fingerprints TO service_role;

ALTER TABLE public.child_profiles
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Children already removed start their 90 days now, as the privacy policy promises.
UPDATE public.child_profiles
SET deleted_at = now()
WHERE is_active = false AND deleted_at IS NULL;

COMMIT;
