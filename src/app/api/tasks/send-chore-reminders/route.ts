import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { authorizeCronRequest } from "@/lib/cron-auth";
import { parseOnboardingState } from "@/lib/onboarding";
import {
  buildReminderStages,
  getLocalDayBounds,
  getLocalWeekday,
  isMissionScheduledToday,
  isQuietTime,
  isReminderDue,
  type ReminderKind,
} from "@/lib/reminders";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSubscriptionAccess } from "@/lib/stripe";
import { getExpiredPushEndpoints } from "@/lib/push-subscription";

export const dynamic = "force-dynamic";

type ChoreRow = {
  id: string;
  title: string;
  frequency: string;
  custom_days: number[] | null;
  due_time: string | null;
  period_unit: string;
  times_per_period: number;
  is_active: boolean;
  reminder_enabled: boolean;
  reminder_minutes_before: number;
  reminder_follow_up_minutes: number | null;
};

type AssignmentRow = {
  id: string;
  family_id: string;
  child_id: string;
  child_profiles: { name: string } | { name: string }[] | null;
  chores: ChoreRow | ChoreRow[] | null;
};

type SubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
  audience: "parent" | "child" | "shared";
  recipient_id: string;
};

type RecipientRow = {
  audience: "parent" | "child" | "shared";
  recipient_id: string;
  push_subscriptions:
    | { endpoint: string; p256dh: string; auth: string }
    | { endpoint: string; p256dh: string; auth: string }[]
    | null;
};

export async function GET(request: NextRequest) {
  const authError = authorizeCronRequest(request);
  if (authError) return authError;

  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidEmail = process.env.VAPID_EMAIL;
  if (!vapidPublic || !vapidPrivate || !vapidEmail) {
    return NextResponse.json({ error: "VAPID not configured" }, { status: 500 });
  }

  webpush.setVapidDetails(`mailto:${vapidEmail}`, vapidPublic, vapidPrivate);
  const admin = createAdminClient();
  const now = new Date();
  const { data: families, error: familiesError } = await admin
    .from("families")
    .select("id, settings, subscription_status");
  if (familiesError) {
    return NextResponse.json({ error: "Could not load families" }, { status: 500 });
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const family of families ?? []) {
    if (!hasSubscriptionAccess(family.subscription_status)) continue;
    if (!parseOnboardingState(family.settings).preferences.choreReminders) continue;

    const { data: familySettings } = await admin
      .from("family_settings")
      .select("timezone, reminder_quiet_start, reminder_quiet_end, parent_overdue_notifications")
      .eq("family_id", family.id)
      .maybeSingle();
    const timeZone = familySettings?.timezone ?? "America/New_York";
    const quietStart = familySettings?.reminder_quiet_start ?? "20:00";
    const quietEnd = familySettings?.reminder_quiet_end ?? "07:00";
    const day = getLocalDayBounds(now, timeZone);
    if (!day || isQuietTime(now, timeZone, quietStart, quietEnd)) continue;

    const [assignmentsResult, completionsResult, progressResult, subscriptionsResult] = await Promise.all([
      admin
        .from("chore_assignments")
        .select("id, family_id, child_id, child_profiles(name), chores!inner(id, title, frequency, custom_days, due_time, period_unit, times_per_period, is_active, reminder_enabled, reminder_minutes_before, reminder_follow_up_minutes)")
        .eq("family_id", family.id)
        .eq("is_active", true)
        .eq("chores.reminder_enabled", true)
        .eq("chores.is_active", true),
      admin
        .from("chore_completions")
        .select("assignment_id, status")
        .eq("family_id", family.id)
        .in("status", ["pending_approval", "approved"])
        .gte("completed_at", day.start.toISOString())
        .lt("completed_at", day.end.toISOString()),
      admin
        .from("mission_progress")
        .select("assignment_id, child_id, started_at, snoozed_until")
        .eq("family_id", family.id)
        .eq("due_on", day.dateKey),
      admin
        .from("push_subscription_recipients")
        .select("audience, recipient_id, push_subscriptions!inner(endpoint, p256dh, auth)")
        .eq("family_id", family.id),
    ]);
    if (
      assignmentsResult.error
      || completionsResult.error
      || progressResult.error
      || subscriptionsResult.error
    ) {
      failed++;
      continue;
    }

    const assignments = (assignmentsResult.data ?? []) as AssignmentRow[];
    const subscriptions = ((subscriptionsResult.data ?? []) as RecipientRow[]).flatMap((recipient) => {
      const subscription = first(recipient.push_subscriptions);
      return subscription ? [{ ...subscription, audience: recipient.audience, recipient_id: recipient.recipient_id }] : [];
    });
    const progressByAssignment = new Map(
      (progressResult.data ?? []).map((row) => [row.assignment_id, row]),
    );
    const completionCountByAssignment = new Map<string, number>();
    for (const completion of completionsResult.data ?? []) {
      completionCountByAssignment.set(
        completion.assignment_id,
        (completionCountByAssignment.get(completion.assignment_id) ?? 0) + 1,
      );
    }

    const weekday = getLocalWeekday(now, timeZone);
    for (const assignment of assignments) {
      const chore = first(assignment.chores);
      const child = first(assignment.child_profiles);
      if (!chore?.is_active || !chore.reminder_enabled || !chore.due_time || !child) continue;
      if (!isMissionScheduledToday({
        frequency: chore.frequency,
        periodUnit: chore.period_unit,
        customDays: chore.custom_days,
        weekday,
      })) continue;
      if ((completionCountByAssignment.get(assignment.id) ?? 0) >= (chore.times_per_period ?? 1)) continue;

      const progress = progressByAssignment.get(assignment.id);
      if (progress?.started_at) continue;
      const childSubscriptions = uniqueSubscriptions(
        subscriptions.filter((subscription) =>
          subscription.audience === "shared"
          || (subscription.audience === "child" && subscription.recipient_id === assignment.child_id),
        ),
      );
      if (!childSubscriptions.length) {
        skipped++;
        continue;
      }

      const stages = buildReminderStages({
        dueOn: day.dateKey,
        dueTime: chore.due_time,
        timeZone,
        minutesBefore: chore.reminder_minutes_before ?? 0,
        followUpMinutes: chore.reminder_follow_up_minutes,
        snoozedUntil: progress?.snoozed_until,
      });

      const stage = stages
        .filter((candidate) => isReminderDue(candidate.scheduledFor, now))
        .sort((left, right) => right.scheduledFor.getTime() - left.scheduledFor.getTime())[0];
      if (!stage) continue;

      const reservation = await reserveReminderDelivery(admin, {
        familyId: family.id,
        childId: assignment.child_id,
        assignmentId: assignment.id,
        dueOn: day.dateKey,
        kind: stage.kind,
        scheduledFor: stage.scheduledFor.toISOString(),
      });
      if (reservation !== "reserved") {
        if (reservation === "duplicate") skipped++;
        else failed++;
        continue;
      }

      const payload = JSON.stringify({
        title: reminderTitle(stage.kind),
        body: reminderBody(stage.kind, child.name, chore.title),
        url: `/kid/${assignment.child_id}/missions/${assignment.id}`,
        tag: `mission-${assignment.id}-${day.dateKey}-${stage.kind}`,
      });
      const results = await Promise.allSettled(
        childSubscriptions.map((subscription) => send(subscription, payload)),
      );
      const successCount = results.filter((result) => result.status === "fulfilled").length;
      const failureCount = results.length - successCount;
      sent += successCount;
      failed += failureCount;

      await admin
        .from("mission_reminder_deliveries")
        .update({
          sent_at: successCount > 0 ? new Date().toISOString() : null,
          device_count: successCount,
          failure_count: failureCount,
        })
        .eq("assignment_id", assignment.id)
        .eq("due_on", day.dateKey)
        .eq("reminder_kind", stage.kind);

      await removeExpiredSubscriptions(admin, childSubscriptions, results);

      if (stage.kind === "follow_up" && familySettings?.parent_overdue_notifications !== false) {
        const parentSubscriptions = uniqueSubscriptions(
          subscriptions.filter((subscription) => subscription.audience === "parent"),
        );
        const parentPayload = JSON.stringify({
          title: "Mission still waiting",
          body: `${child.name} has not started ${chore.title} yet.`,
          url: "/parent/chores",
          tag: `parent-mission-${assignment.id}-${day.dateKey}`,
        });
        const parentResults = await Promise.allSettled(
          parentSubscriptions.map((subscription) => send(subscription, parentPayload)),
        );
        sent += parentResults.filter((result) => result.status === "fulfilled").length;
        failed += parentResults.filter((result) => result.status === "rejected").length;
        await removeExpiredSubscriptions(admin, parentSubscriptions, parentResults);
      }
    }
  }

  return NextResponse.json({ sent, failed, skipped, checkedAt: now.toISOString() });
}

function first<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

function send(subscription: SubscriptionRow, payload: string) {
  return webpush.sendNotification({
    endpoint: subscription.endpoint,
    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
  }, payload);
}

function reminderTitle(kind: ReminderKind): string {
  if (kind === "get_ready") return "Get ready for your Mission";
  if (kind === "follow_up") return "Your Mission is still waiting";
  if (kind === "snooze") return "Ready now?";
  return "Mission time!";
}

function reminderBody(kind: ReminderKind, childName: string, title: string): string {
  if (kind === "get_ready") return `${childName}, ${title} is coming up soon.`;
  if (kind === "follow_up") return `Start ${title} and keep your day moving.`;
  if (kind === "snooze") return `${title} is ready when you are.`;
  return `${childName}, start ${title} and earn your Credits.`;
}

function uniqueSubscriptions(subscriptions: SubscriptionRow[]): SubscriptionRow[] {
  return [...new Map(subscriptions.map((subscription) => [subscription.endpoint, subscription])).values()];
}

async function removeExpiredSubscriptions(
  admin: ReturnType<typeof createAdminClient>,
  subscriptions: SubscriptionRow[],
  results: PromiseSettledResult<unknown>[],
) {
  const expired = getExpiredPushEndpoints(subscriptions, results);
  if (expired.length) {
    await admin.from("push_subscriptions").delete().in("endpoint", expired);
  }
}

async function reserveReminderDelivery(
  admin: ReturnType<typeof createAdminClient>,
  input: {
    familyId: string;
    childId: string;
    assignmentId: string;
    dueOn: string;
    kind: ReminderKind;
    scheduledFor: string;
  },
): Promise<"reserved" | "duplicate" | "error"> {
  const { error } = await admin.from("mission_reminder_deliveries").insert({
    family_id: input.familyId,
    child_id: input.childId,
    assignment_id: input.assignmentId,
    due_on: input.dueOn,
    reminder_kind: input.kind,
    scheduled_for: input.scheduledFor,
  });
  if (!error) return "reserved";
  if (error.code !== "23505") return "error";

  const { data: existing, error: readError } = await admin
    .from("mission_reminder_deliveries")
    .select("sent_at, failure_count, attempt_count, attempted_at")
    .eq("assignment_id", input.assignmentId)
    .eq("due_on", input.dueOn)
    .eq("reminder_kind", input.kind)
    .maybeSingle();
  if (readError || !existing) return "error";
  if (existing.sent_at || existing.failure_count === 0 || existing.attempt_count >= 3) {
    return "duplicate";
  }
  if (Date.now() - new Date(existing.attempted_at).getTime() < 2 * 60_000) {
    return "duplicate";
  }

  const { error: retryError } = await admin
    .from("mission_reminder_deliveries")
    .update({
      attempted_at: new Date().toISOString(),
      attempt_count: existing.attempt_count + 1,
      failure_count: 0,
      device_count: 0,
    })
    .eq("assignment_id", input.assignmentId)
    .eq("due_on", input.dueOn)
    .eq("reminder_kind", input.kind)
    .is("sent_at", null);
  return retryError ? "error" : "reserved";
}
