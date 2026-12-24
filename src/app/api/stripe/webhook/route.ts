import { NextResponse } from "next/server"
import type Stripe from "stripe"
import { getStripe } from "@/lib/stripe"
import { syncStripeSubscription } from "@/lib/stripe-subscriptions"
import { sendTrialEmail } from "@/lib/trial-emails"
import { logger } from "@/lib/logger"

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature")
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!signature || !secret) {
    return NextResponse.json({ error: "Webhook is not configured" }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret)
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 })
  }

  try {
    if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      await syncStripeSubscription(event.data.object)
    }
    await sendTrialEmail(event)
  } catch (error) {
    logger.error("stripe_webhook_sync_failed", { error: error instanceof Error ? error.message : String(error) })
    return NextResponse.json({ error: "Subscription sync failed" }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
