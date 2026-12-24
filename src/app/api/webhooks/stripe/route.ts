import { NextResponse } from "next/server"
import type Stripe from "stripe"
import { getStripe } from "@/lib/stripe"
import { syncStripeSubscription } from "@/lib/stripe-subscriptions"
import { sendTrialEmail } from "@/lib/trial-emails"
import { logger } from "@/lib/logger"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

// Events we care about — all others are acknowledged and ignored.
const HANDLED_EVENTS = new Set<Stripe.Event.Type>([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.trial_will_end",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
])

export async function POST(request: Request): Promise<NextResponse> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    logger.error("stripe_webhook_secret_missing")
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 })
  }

  // Raw body is required for signature verification — must read before any other parsing.
  const rawBody = await request.text()
  const signature = request.headers.get("stripe-signature")
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (err) {
    logger.warn("stripe_webhook_signature_invalid", {
      error: err instanceof Error ? err.message : String(err),
    })
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  if (!HANDLED_EVENTS.has(event.type)) {
    return NextResponse.json({ received: true, skipped: true })
  }

  try {
    await handleEvent(event)
  } catch (err) {
    logger.error("stripe_webhook_handler_error", {
      event: event.type,
      id: event.id,
      error: err instanceof Error ? err.message : String(err),
    })
    // Return 500 so Stripe retries delivery.
    return NextResponse.json({ error: "Handler failed" }, { status: 500 })
  }

  logger.info("stripe_webhook_handled", { event: event.type, id: event.id })
  return NextResponse.json({ received: true })
}

async function handleEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription
      await syncStripeSubscription(subscription)
      await sendTrialEmail(event)
      break
    }

    case "customer.subscription.trial_will_end":
      await sendTrialEmail(event)
      break

    case "invoice.payment_succeeded": {
      const invoice = event.data.object as Stripe.Invoice
      const sub = invoice.parent?.subscription_details?.subscription
      const subscriptionId = typeof sub === "string" ? sub : sub?.id
      if (subscriptionId) {
        const subscription = await getStripe().subscriptions.retrieve(subscriptionId)
        await syncStripeSubscription(subscription)
      }
      break
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice
      const sub = invoice.parent?.subscription_details?.subscription
      const subscriptionId = typeof sub === "string" ? sub : sub?.id
      if (subscriptionId) {
        const subscription = await getStripe().subscriptions.retrieve(subscriptionId)
        await syncStripeSubscription(subscription)
        logger.warn("stripe_payment_failed", {
          subscription: subscriptionId,
          customer:
            typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id,
          attemptCount: invoice.attempt_count,
        })
      }
      break
    }
  }
}
