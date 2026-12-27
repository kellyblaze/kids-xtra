import type Stripe from "stripe"

interface CheckoutSessionInput {
  customerId: string
  familyId: string
  priceId: string
  appUrl: string
  consentedAt: string
}

export function buildCheckoutSessionParams({
  customerId,
  familyId,
  priceId,
  appUrl,
  consentedAt,
}: CheckoutSessionInput): Stripe.Checkout.SessionCreateParams {
  return {
    mode: "subscription",
    customer: customerId,
    client_reference_id: familyId,
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: {
      trial_period_days: 30,
      metadata: { family_id: familyId },
    },
    metadata: { family_id: familyId, billing_consent_at: consentedAt },
    success_url: `${appUrl}/parent/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/parent/billing?checkout=cancelled`,
    allow_promotion_codes: true,
    // Managed Payments is on by default for this account. It would add tax on top
    // of the $6 the parent agrees to, so it stays off here.
    managed_payments: { enabled: false },
  }
}
