import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { isReminderDue } from "../src/lib/reminders.ts"

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

test("the reminder schedule reaches a reminder set for any minute of the hour", () => {
  const match = /'\*\/(\d+) \* \* \* \*'/.exec(read("scripts/schedule-reminders.sql"))
  assert.ok(match, "expected an every-N-minutes schedule")
  const interval = Number(match[1])

  for (let minute = 0; minute < 60; minute++) {
    const scheduledFor = new Date(Date.UTC(2026, 11, 7, 17, minute))
    const nextRun = new Date(Date.UTC(2026, 11, 7, 17, Math.ceil(minute / interval) * interval))
    assert.ok(isReminderDue(scheduledFor, nextRun), `missed a reminder at minute ${minute}`)
  }
})

test("Vercel does not also run reminders on its own daily schedule", () => {
  const { crons } = JSON.parse(read("vercel.json")) as { crons: { path: string }[] }
  assert.ok(!crons.some((cron) => cron.path === "/api/tasks/send-chore-reminders"))
})

test("reminders and the weekly email skip families without a current subscription", () => {
  for (const task of ["send-chore-reminders", "send-weekly-report"]) {
    const source = read(`src/app/api/tasks/${task}/route.ts`)
    assert.match(source, /hasSubscriptionAccess\(family\.subscription_status\)\) continue/, task)
    assert.match(source, /\.select\("id, [^"]*subscription_status"\)/, task)
  }
})
