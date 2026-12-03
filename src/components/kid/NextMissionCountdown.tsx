"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BellRing, Clock3 } from "lucide-react";

export function NextMissionCountdown({
  childId,
  assignmentId,
  title,
  dueAt,
}: {
  childId: string;
  assignmentId: string;
  title: string;
  dueAt: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  const audioUnlocked = useRef(false);
  const played = useRef(false);
  const dueTime = new Date(dueAt).getTime();
  const remaining = dueTime - now;
  const dueNow = remaining <= 0 && remaining > -15 * 60_000;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const unlock = () => {
      audioUnlocked.current = true;
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  useEffect(() => {
    if (!dueNow || played.current || !audioUnlocked.current) return;
    if (window.localStorage.getItem("kidsxtra-mission-chime") === "off") return;
    played.current = true;
    playChime();
  }, [dueNow]);

  return (
    <Link
      href={`/kid/${childId}/missions/${assignmentId}`}
      className={`flex items-center gap-4 rounded-2xl border p-4 shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-cyan-300 ${
        dueNow
          ? "animate-pulse border-amber-200 bg-amber-300 text-amber-950"
          : "border-cyan-300/40 bg-cyan-300/10 text-white"
      }`}
    >
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${dueNow ? "bg-white/50" : "bg-cyan-300/15"}`}>
        {dueNow ? <BellRing className="size-7" /> : <Clock3 className="size-7 text-cyan-200" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-black uppercase">{dueNow ? "Mission time" : "Next Mission"}</span>
        <span className="block truncate text-lg font-black">{title}</span>
      </span>
      <span className="shrink-0 rounded-full bg-white/20 px-3 py-1.5 text-xs font-black">
        {dueNow ? "Start" : formatRemaining(remaining)}
      </span>
    </Link>
  );
}

function formatRemaining(milliseconds: number): string {
  if (milliseconds <= 0) return "Ready";
  const totalMinutes = Math.max(1, Math.ceil(milliseconds / 60_000));
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

function playChime() {
  try {
    const AudioContextClass = window.AudioContext
      ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.15, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.7);
    gain.connect(context.destination);
    for (const [offset, frequency] of [[0, 659], [0.18, 784]] as const) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(context.currentTime + offset);
      oscillator.stop(context.currentTime + offset + 0.45);
    }
    window.setTimeout(() => void context.close(), 1000);
  } catch {
    // Browser audio policies may still suppress background sound.
  }
}
