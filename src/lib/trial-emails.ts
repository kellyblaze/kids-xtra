import "server-only"
import type Stripe from "stripe"
import { getAppUrl, getStripe } from "@/lib/stripe"
import { buildTrialEmail, trialEmailKind } from "@/lib/trial-email-content"

export async function sendTrialEmail(event: Stripe.Event): Promise<void> {
  if (
    event.type !== "customer.subscription.created" &&
    event.type !== "customer.subscription.trial_will_end"
  ) return

  const subscription = event.data.object
  const kind = trialEmailKind(event.type, subscription)
  if (!kind || !subscription.trial_end) return

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured")

  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id
  const customer = await getStripe().customers.retrieve(customerId)
  if (customer.deleted || !customer.email) return

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Stripe retries webhooks, and two webhook routes exist: send once.
      "Idempotency-Key": `trial-${kind}/${subscription.id}`,
    },
    body: JSON.stringify({
      from: "Kids Xtra <noreply@kidsxtra.cc>",
      to: customer.email,
      ...buildTrialEmail(kind, subscription.trial_end, getAppUrl()),
    }),
  })

  if (!response.ok) throw new Error(`Trial email failed with status ${response.status}`)
}
