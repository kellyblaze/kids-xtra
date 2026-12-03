"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, TabletSmartphone } from "lucide-react";
import {
  getCurrentPushSubscription,
  getOrCreatePushSubscription,
  pushIsSupported,
} from "@/lib/push-client";

type ReminderMode = "child" | "shared";

export function KidReminderToggle({
  childId,
  childName,
  canPairShared,
}: {
  childId: string;
  childName: string;
  canPairShared: boolean;
}) {
  const [supported, setSupported] = useState(false);
  const [mode, setMode] = useState<ReminderMode | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [chimeEnabled, setChimeEnabled] = useState(true);

  useEffect(() => {
    if (!pushIsSupported()) return;
    queueMicrotask(() => {
      setSupported(true);
      setChimeEnabled(window.localStorage.getItem("kidsxtra-mission-chime") !== "off");
    });
    getCurrentPushSubscription()
      .then(async (subscription) => {
        if (!subscription) return;
        const response = await fetch("/api/push/kid-subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "status",
            childId,
            subscription: subscription.toJSON(),
          }),
        });
        if (!response.ok) return;
        const result = await response.json() as { active?: boolean; mode?: ReminderMode | null };
        if (result.active) setMode(result.mode ?? null);
      })
      .catch(() => {});
  }, [childId]);

  if (!supported) return null;

  async function enable(nextMode: ReminderMode) {
    if (pending) return;
    setPending(true);
    setMessage(null);
    try {
      const subscription = await getOrCreatePushSubscription();
      const response = await fetch("/api/push/kid-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          childId,
          mode: nextMode,
          subscription: subscription.toJSON(),
        }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not enable reminders");
      setMode(nextMode);
      setMessage(nextMode === "shared" ? "Shared tablet reminders are on." : `${childName}'s reminders are on.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Notifications are blocked in device settings.");
    } finally {
      setPending(false);
    }
  }

  async function disable() {
    if (pending) return;
    setPending(true);
    setMessage(null);
    try {
      const subscription = await getCurrentPushSubscription();
      if (subscription) {
        const response = await fetch("/api/push/kid-subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ childId, endpoint: subscription.endpoint }),
        });
        const result = await response.json().catch(() => ({})) as { removeBrowserSubscription?: boolean };
        if (!response.ok) throw new Error("Could not disable reminders");
        if (result.removeBrowserSubscription) await subscription.unsubscribe();
      }
      setMode(null);
      setMessage("Mission reminders are off on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not disable reminders");
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="relative">
      <summary
        title="Mission reminder settings"
        className={`flex size-10 cursor-pointer list-none items-center justify-center rounded-xl border-2 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-500 ${
          mode ? "border-violet-300 bg-violet-100 text-violet-700" : "border-slate-200 bg-white text-slate-500"
        }`}
      >
        {mode ? <Bell className="size-5" /> : <BellOff className="size-5" />}
      </summary>
      <div className="absolute right-0 top-12 z-30 w-72 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700">
            <TabletSmartphone className="size-5" />
          </span>
          <div>
            <p className="text-sm font-black">Mission reminders</p>
            <p className="mt-1 text-xs font-medium text-slate-500">Pair this device so reminders open the right Mission.</p>
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => void enable("child")}
            className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-black text-white transition-colors hover:bg-violet-700 disabled:opacity-50"
          >
            Remind {childName}
          </button>
          {canPairShared && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void enable("shared")}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Use as shared family tablet
            </button>
          )}
          {mode && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void disable()}
              className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 disabled:opacity-50"
            >
              Turn off on this device
            </button>
          )}
          <label className="mt-1 flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs font-bold text-slate-600">
            <input
              type="checkbox"
              checked={chimeEnabled}
              onChange={(event) => {
                setChimeEnabled(event.target.checked);
                window.localStorage.setItem("kidsxtra-mission-chime", event.target.checked ? "on" : "off");
              }}
              className="size-4 accent-violet-600"
            />
            Play a chime while KidsXtra is open
          </label>
        </div>
        {message && <p className="mt-3 text-xs font-semibold text-slate-600" role="status">{message}</p>}
      </div>
    </details>
  );
}
