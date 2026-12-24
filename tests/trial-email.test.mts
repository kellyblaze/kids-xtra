import test from "node:test"
import assert from "node:assert/strict"

import { buildTrialEmail, formatChargeDate, trialEmailKind } from "../src/lib/trial-email-content.ts"

const trialEnd = Date.UTC(2027, 0, 15, 20) / 1000

test("sends a confirmation when a trial starts", () => {
  assert.equal(
    trialEmailKind("customer.subscription.created", { status: "trialing", cancel_at_period_end: false }),
    "started",
  )
})

test("sends a reminder before the first charge", () => {
  assert.equal(
    trialEmailKind("customer.subscription.trial_will_end", { status: "trialing", cancel_at_period_end: false }),
    "reminder",
  )
})

test("skips the reminder when the parent already cancelled", () => {
  assert.equal(
    trialEmailKind("customer.subscription.trial_will_end", { status: "trialing", cancel_at_period_end: true }),
    null,
  )
})

test("ignores other events", () => {
  assert.equal(
    trialEmailKind("customer.subscription.updated", { status: "trialing", cancel_at_period_end: false }),
    null,
  )
})

test("states the trial end date, price and cancel link", () => {
  for (const kind of ["started", "reminder"] as const) {
    const email = buildTrialEmail(kind, trialEnd, "https://www.kidsxtra.cc")

    assert.match(email.html, /January 15, 2027/)
    assert.match(email.html, /\$6\/month/)
    assert.match(email.html, /https:\/\/www\.kidsxtra\.cc\/parent\/settings/)
    assert.ok(email.subject.length > 0)
  }
})

test("never shows a date later than the parent's local date in the US", () => {
  assert.equal(formatChargeDate(new Date("2027-01-16T03:00:00Z")), "January 15, 2027")
})
