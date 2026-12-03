"use server";

import { revalidatePath } from "next/cache";
import { authorizeChildAccess } from "@/lib/kid-authorization";
import { getLocalDateKey, zonedDateTimeToUtc } from "@/lib/reminders";
import { createAdminClient } from "@/lib/supabase/admin";

async function getMissionContext(assignmentId: string, childId: string) {
  const authorization = await authorizeChildAccess(childId);
  if (!authorization) return null;

  const admin = createAdminClient();
  const [{ data: assignment }, { data: settings }] = await Promise.all([
    admin
      .from("chore_assignments")
      .select("id, family_id, child_id, chores(id, title, is_active, due_time, reminder_enabled)")
      .eq("id", assignmentId)
      .eq("child_id", childId)
      .eq("family_id", authorization.familyId)
      .eq("is_active", true)
      .maybeSingle(),
    admin
      .from("family_settings")
      .select("timezone")
      .eq("family_id", authorization.familyId)
      .maybeSingle(),
  ]);
  const chore = Array.isArray(assignment?.chores)
    ? assignment.chores[0]
    : assignment?.chores;
  if (!assignment || !chore?.is_active) return null;

  const timeZone = settings?.timezone ?? "America/New_York";
  const dueOn = getLocalDateKey(new Date(), timeZone);
  return {
    admin,
    assignment,
    chore,
    dueOn,
    dueAt: chore.due_time ? zonedDateTimeToUtc(dueOn, chore.due_time, timeZone) : null,
  };
}

export async function startMission(assignmentId: string, childId: string) {
  const context = await getMissionContext(assignmentId, childId);
  if (!context) return { error: "Mission not found" };

  const now = new Date().toISOString();
  const { error } = await context.admin.from("mission_progress").upsert({
    family_id: context.assignment.family_id,
    child_id: childId,
    assignment_id: assignmentId,
    due_on: context.dueOn,
    started_at: now,
    snoozed_until: null,
  }, { onConflict: "assignment_id,due_on" });
  if (error) return { error: "Could not start this Mission" };

  await context.admin.from("activity_logs").insert({
    family_id: context.assignment.family_id,
    child_id: childId,
    actor_type: "child",
    event_type: "mission_started",
    metadata: { mission_title: context.chore.title, assignment_id: assignmentId },
  });

  revalidatePath(`/kid/${childId}/missions`);
  revalidatePath(`/kid/${childId}/missions/${assignmentId}`);
  return { success: true };
}

export async function snoozeMission(assignmentId: string, childId: string) {
  const context = await getMissionContext(assignmentId, childId);
  if (!context) return { error: "Mission not found" };
  if (
    !context.chore.reminder_enabled
    || !context.dueAt
    || Math.abs(Date.now() - context.dueAt.getTime()) > 2 * 60 * 60_000
  ) {
    return { error: "Snooze is only available near Mission time" };
  }

  const { data: existing } = await context.admin
    .from("mission_progress")
    .select("id, started_at, snooze_count")
    .eq("assignment_id", assignmentId)
    .eq("due_on", context.dueOn)
    .maybeSingle();

  if (existing?.started_at) return { error: "This Mission is already started" };
  if ((existing?.snooze_count ?? 0) >= 1) return { error: "Snooze was already used today" };

  const snoozedUntil = new Date(Date.now() + 10 * 60_000).toISOString();
  const { error } = await context.admin.from("mission_progress").upsert({
    family_id: context.assignment.family_id,
    child_id: childId,
    assignment_id: assignmentId,
    due_on: context.dueOn,
    snoozed_until: snoozedUntil,
    snooze_count: 1,
  }, { onConflict: "assignment_id,due_on" });
  if (error) return { error: "Could not snooze this Mission" };

  revalidatePath(`/kid/${childId}/missions/${assignmentId}`);
  return { success: true, snoozedUntil };
}
