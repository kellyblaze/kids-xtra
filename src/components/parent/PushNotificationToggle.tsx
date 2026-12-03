"use client";

import { useState, useEffect } from "react";
import { Bell, BellOff } from "lucide-react";
import {
  getCurrentPushSubscription,
  getOrCreatePushSubscription,
  pushIsSupported,
} from "@/lib/push-client";

export function PushNotificationToggle() {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!pushIsSupported()) return;

    queueMicrotask(() => {
      setSupported(true);
      setPermission(Notification.permission);
    });

    getCurrentPushSubscription()
      .then(async (sub) => {
        if (!sub) return setSubscribed(false);
        const response = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "status", subscription: sub.toJSON() }),
        });
        if (!response.ok) return setSubscribed(false);
        const result = await response.json() as { active?: boolean };
        setSubscribed(result.active === true);
      })
      .catch(() => {});
  }, []);

  if (!supported) return null;

  async function handleToggle() {
    if (pending) return;
    setPending(true);
    try {
      if (subscribed) {
        const sub = await getCurrentPushSubscription();
        if (sub) {
          const response = await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          const result = await response.json().catch(() => ({})) as { removeBrowserSubscription?: boolean };
          if (!response.ok) throw new Error("Could not disable notifications");
          if (result.removeBrowserSubscription) await sub.unsubscribe();
          setSubscribed(false);
        }
      } else {
        const sub = await getOrCreatePushSubscription();
        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subscription: sub.toJSON() }),
        });
        if (res.ok) {
          setSubscribed(true);
          setPermission("granted");
        }
      }
    } catch {
      // Permission denied or push manager unavailable
    } finally {
      setPending(false);
    }
  }

  const title =
    permission === "denied"
      ? "Notifications blocked — enable in browser settings"
      : subscribed
        ? "Disable push notifications"
        : "Get notified when kids submit Missions";

  return (
    <button
      onClick={handleToggle}
      disabled={pending || permission === "denied"}
      title={title}
      className={`p-2 rounded-xl transition-all ${
        subscribed
          ? "text-violet-600 bg-violet-100 hover:bg-violet-200"
          : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
      } disabled:opacity-40`}
    >
      {subscribed ? (
        <Bell className="w-5 h-5" />
      ) : (
        <BellOff className="w-5 h-5" />
      )}
    </button>
  );
}
