"use client";

import { useState, useTransition } from "react";
import { BellRing, Play, TimerReset } from "lucide-react";
import { snoozeMission, startMission } from "@/app/actions/mission-progress-actions";
import { MarkDoneButton } from "@/components/kid/MarkDoneButton";

export function MissionStartControls({
  assignmentId,
  childId,
  started,
  snoozeUsed,
  snoozedUntil,
  canSnooze,
  requiresPhoto,
  checklistItems,
}: {
  assignmentId: string;
  childId: string;
  started: boolean;
  snoozeUsed: boolean;
  snoozedUntil: string | null;
  canSnooze: boolean;
  requiresPhoto: boolean;
  checklistItems: string[];
}) {
  const [isPending, startTransition] = useTransition();
  const [isStarted, setIsStarted] = useState(started);
  const [isSnoozed, setIsSnoozed] = useState(snoozeUsed);
  const [message, setMessage] = useState<string | null>(
    snoozedUntil ? `Reminder set for ${new Date(snoozedUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : null,
  );

  function begin() {
    setMessage(null);
    startTransition(async () => {
      const result = await startMission(assignmentId, childId);
      if (result.error) setMessage(result.error);
      else {
        setIsStarted(true);
        setMessage("Mission started. You’ve got this!");
      }
    });
  }

  function snooze() {
    setMessage(null);
    startTransition(async () => {
      const result = await snoozeMission(assignmentId, childId);
      if (result.error) setMessage(result.error);
      else {
        setIsSnoozed(true);
        setMessage("Okay, we’ll remind you once in 10 minutes.");
      }
    });
  }

  return (
    <div className="space-y-3">
      {isStarted ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-300/40 bg-emerald-300/15 p-4 text-emerald-50">
          <BellRing className="size-6 shrink-0" />
          <div>
            <p className="font-black">Mission in progress</p>
            <p className="text-xs font-bold text-emerald-100">Finish the steps below, then send it for Mission Check.</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <button
            type="button"
            disabled={isPending}
            onClick={begin}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-base font-black text-emerald-950 shadow-[0_5px_0_#047857] transition-transform hover:-translate-y-0.5 active:translate-y-1 disabled:opacity-50"
          >
            <Play className="size-5 fill-current" />
            I’m Starting
          </button>
          {canSnooze && (
            <button
              type="button"
              disabled={isPending || isSnoozed}
              onClick={snooze}
              className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-black text-white transition-colors hover:bg-white/15 disabled:opacity-40"
            >
              <TimerReset className="size-5" />
              {isSnoozed ? "Snoozed" : "10 min"}
            </button>
          )}
        </div>
      )}
      {message && <p className="text-center text-xs font-bold text-cyan-100" role="status">{message}</p>}
      {isStarted && (
        <div className="border-t border-white/10 pt-4">
          <p className="mb-3 text-center text-sm font-black text-cyan-100">Finished every step?</p>
          <MarkDoneButton
            assignmentId={assignmentId}
            childId={childId}
            requiresPhoto={requiresPhoto}
            checklistItems={checklistItems}
          />
        </div>
      )}
    </div>
  );
}
