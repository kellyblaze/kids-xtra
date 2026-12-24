export type TrialEmailKind = "started" | "reminder"

interface TrialState {
  status: string
  cancel_at_period_end: boolean
  cancel_at?: number | null
}

// Pacific time so a US parent never sees a date later than their own.
export function formatChargeDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Los_Angeles" }).format(date)
}

export function trialEmailKind(eventType: string, subscription: TrialState): TrialEmailKind | null {
  if (subscription.status !== "trialing") return null
  if (eventType === "customer.subscription.created") return "started"
  if (eventType !== "customer.subscription.trial_will_end") return null
  return subscription.cancel_at_period_end || subscription.cancel_at ? null : "reminder"
}

export function buildTrialEmail(kind: TrialEmailKind, trialEnd: number, appUrl: string) {
  const date = formatChargeDate(new Date(trialEnd * 1000))
  const cancelUrl = `${appUrl}/parent/settings`
  const subject = kind === "started"
    ? `Your Kids Xtra free month ends ${date}`
    : `Reminder: your first Kids Xtra charge is on ${date}`
  const opening = kind === "started"
    ? "Your free month has started."
    : "Your free month is almost over."

  const html = `
    <p>${opening}</p>
    <p>Your trial ends on <strong>${date}</strong>. On that date your card is charged <strong>$6/month</strong>, and it repeats every month until you cancel.</p>
    <p><a href="${cancelUrl}">Cancel or manage your subscription</a> (log in, then choose Manage subscription). Cancel before ${date} and you will not be charged.</p>
    <p>Kids Xtra</p>
  `

  return { subject, html }
}
