BEGIN;

-- Mission reminder configuration is additive. Existing Missions remain unchanged
-- until a parent explicitly enables reminders for them.
ALTER TABLE public.chores
  ADD COLUMN IF NOT EXISTS reminder_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_minutes_before integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reminder_follow_up_minutes integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chores_reminder_minutes_before_check'
  ) THEN
    ALTER TABLE public.chores
      ADD CONSTRAINT chores_reminder_minutes_before_check
      CHECK (reminder_minutes_before BETWEEN 0 AND 120);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chores_reminder_follow_up_minutes_check'
  ) THEN
    ALTER TABLE public.chores
      ADD CONSTRAINT chores_reminder_follow_up_minutes_check
      CHECK (
        reminder_follow_up_minutes IS NULL
        OR reminder_follow_up_minutes BETWEEN 10 AND 120
      );
  END IF;
END $$;

ALTER TABLE public.family_settings
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'America/New_York',
  ADD COLUMN IF NOT EXISTS reminder_quiet_start time NOT NULL DEFAULT '20:00',
  ADD COLUMN IF NOT EXISTS reminder_quiet_end time NOT NULL DEFAULT '07:00',
  ADD COLUMN IF NOT EXISTS parent_overdue_notifications boolean NOT NULL DEFAULT true;

-- Some environments already have this table because parent push shipped before
-- its schema was captured in migrations. CREATE/ALTER keeps both paths safe.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint text PRIMARY KEY,
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.parent_profiles(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS device_name text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.push_subscriptions
  ALTER COLUMN parent_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS push_subscriptions_family_id_idx
  ON public.push_subscriptions(family_id);

CREATE TABLE IF NOT EXISTS public.push_subscription_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL REFERENCES public.push_subscriptions(endpoint) ON DELETE CASCADE,
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  audience text NOT NULL,
  recipient_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT push_subscription_recipients_audience_check
    CHECK (audience IN ('parent', 'child', 'shared')),
  CONSTRAINT push_subscription_recipients_unique
    UNIQUE (endpoint, audience, recipient_id)
);

-- Existing push devices belong to parents. Capture that relationship without
-- changing the endpoint row, so the same browser can later serve kid reminders.
INSERT INTO public.push_subscription_recipients (
  endpoint,
  family_id,
  audience,
  recipient_id
)
SELECT endpoint, family_id, 'parent', parent_id
FROM public.push_subscriptions
WHERE parent_id IS NOT NULL
ON CONFLICT (endpoint, audience, recipient_id) DO NOTHING;

CREATE INDEX IF NOT EXISTS push_subscription_recipients_family_audience_idx
  ON public.push_subscription_recipients(family_id, audience);
CREATE INDEX IF NOT EXISTS push_subscription_recipients_recipient_idx
  ON public.push_subscription_recipients(recipient_id, audience);

CREATE TABLE IF NOT EXISTS public.mission_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES public.child_profiles(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.chore_assignments(id) ON DELETE CASCADE,
  due_on date NOT NULL,
  started_at timestamptz,
  snoozed_until timestamptz,
  snooze_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mission_progress_snooze_count_check CHECK (snooze_count BETWEEN 0 AND 1),
  CONSTRAINT mission_progress_assignment_due_unique UNIQUE (assignment_id, due_on)
);

CREATE INDEX IF NOT EXISTS mission_progress_family_due_idx
  ON public.mission_progress(family_id, due_on);
CREATE INDEX IF NOT EXISTS mission_progress_child_due_idx
  ON public.mission_progress(child_id, due_on);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'mission_progress_updated_at'
  ) THEN
    CREATE TRIGGER mission_progress_updated_at
      BEFORE UPDATE ON public.mission_progress
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.mission_reminder_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES public.child_profiles(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.chore_assignments(id) ON DELETE CASCADE,
  due_on date NOT NULL,
  reminder_kind text NOT NULL,
  scheduled_for timestamptz NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  device_count integer NOT NULL DEFAULT 0,
  failure_count integer NOT NULL DEFAULT 0,
  attempt_count integer NOT NULL DEFAULT 1,
  CONSTRAINT mission_reminder_deliveries_kind_check
    CHECK (reminder_kind IN ('get_ready', 'due', 'follow_up', 'snooze')),
  CONSTRAINT mission_reminder_deliveries_unique
    UNIQUE (assignment_id, due_on, reminder_kind)
);

CREATE INDEX IF NOT EXISTS mission_reminder_deliveries_family_scheduled_idx
  ON public.mission_reminder_deliveries(family_id, scheduled_for DESC);
CREATE INDEX IF NOT EXISTS mission_reminder_deliveries_unsent_idx
  ON public.mission_reminder_deliveries(scheduled_for)
  WHERE sent_at IS NULL;
CREATE INDEX IF NOT EXISTS chore_completions_family_completed_idx
  ON public.chore_completions(family_id, completed_at DESC)
  WHERE status IN ('pending_approval', 'approved');

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscription_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscription_recipients FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mission_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_progress FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mission_reminder_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_reminder_deliveries FORCE ROW LEVEL SECURITY;

-- These tables are written through authenticated server endpoints only.
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
REVOKE ALL ON public.push_subscription_recipients FROM anon, authenticated;
REVOKE ALL ON public.mission_progress FROM anon, authenticated;
REVOKE ALL ON public.mission_reminder_deliveries FROM anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'chores'
      AND column_name = 'reminder_enabled'
  ) THEN
    RAISE EXCEPTION 'Mission reminder migration verification failed';
  END IF;
END $$;

COMMIT;
