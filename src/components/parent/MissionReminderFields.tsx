"use client";

import { useState } from "react";
import { Bell, Clock3 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { REMINDER_FOLLOW_UP_MINUTES, REMINDER_LEAD_MINUTES } from "@/lib/reminders";

type Props = {
  initialDueTime?: string | null;
  initialEnabled?: boolean;
  initialMinutesBefore?: number;
  initialFollowUpMinutes?: number | null;
  remindersAvailable?: boolean;
};

const TIME_PRESETS = [
  { label: "Morning", value: "07:00" },
  { label: "After school", value: "16:00" },
  { label: "Evening", value: "19:00" },
] as const;

export function MissionReminderFields({
  initialDueTime,
  initialEnabled = false,
  initialMinutesBefore = 15,
  initialFollowUpMinutes = 30,
  remindersAvailable = true,
}: Props) {
  const [dueTime, setDueTime] = useState(initialDueTime?.slice(0, 5) ?? "");
  const [enabled, setEnabled] = useState(initialEnabled && Boolean(initialDueTime));

  function toggleReminder() {
    setEnabled((current) => {
      const next = !current;
      if (next && !dueTime) setDueTime("16:00");
      return next;
    });
  }

  return (
    <section className="space-y-4 border-t border-slate-200 pt-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
          <Clock3 className="size-5" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Mission time</h3>
          <p className="text-xs text-muted-foreground">Set when this Mission should be finished.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Quick due time choices">
        {TIME_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            onClick={() => setDueTime(preset.value)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-violet-600 ${
              dueTime === preset.value
                ? "border-violet-600 bg-violet-50 text-violet-700"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="due_time">Due time (optional)</Label>
        <Input
          id="due_time"
          name="due_time"
          type="time"
          value={dueTime}
          onChange={(event) => {
            setDueTime(event.target.value);
            if (!event.target.value) setEnabled(false);
          }}
        />
      </div>

      {remindersAvailable ? <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={toggleReminder}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-violet-600 active:scale-[.99]"
      >
        <span className="flex items-center gap-3">
          <Bell className={`size-5 ${enabled ? "text-violet-600" : "text-slate-400"}`} />
          <span>
            <span className="block text-sm font-semibold">Remind the child</span>
            <span className="block text-xs text-muted-foreground">Send this Mission to their paired device.</span>
          </span>
        </span>
        <span className={`relative h-7 w-12 rounded-full transition-colors ${enabled ? "bg-violet-600" : "bg-slate-200"}`}>
          <span className={`absolute top-1 size-5 rounded-full bg-white transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} />
        </span>
      </button> : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-600">
          Timed reminders are available for Missions scheduled by day.
        </div>
      )}

      <input type="hidden" name="reminder_enabled" value={String(enabled && remindersAvailable)} />

      {enabled && remindersAvailable && (
        <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reminder_minutes_before">Get-ready reminder</Label>
            <select
              id="reminder_minutes_before"
              name="reminder_minutes_before"
              defaultValue={String(initialMinutesBefore)}
              className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {REMINDER_LEAD_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0 ? "At Mission time only" : `${minutes} minutes before`}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reminder_follow_up_minutes">If still waiting</Label>
            <select
              id="reminder_follow_up_minutes"
              name="reminder_follow_up_minutes"
              defaultValue={initialFollowUpMinutes ? String(initialFollowUpMinutes) : "0"}
              className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="0">No follow-up</option>
              {REMINDER_FOLLOW_UP_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 60 ? "After 1 hour" : `After ${minutes} minutes`}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">Kids receive at most these selected prompts. Starting or finishing the Mission stops later reminders.</p>
        </div>
      )}
    </section>
  );
}
