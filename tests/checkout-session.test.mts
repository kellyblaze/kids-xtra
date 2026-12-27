import test from "node:test"
import assert from "node:assert/strict"

import { buildCheckoutSessionParams } from "../src/lib/checkout-session.ts"

const params = buildCheckoutSessionParams({
  customerId: "cus_test",
  familyId: "family-1",
  priceId: "price_test",
  appUrl: "https://example.test",
  consentedAt: "2026-01-01T00:00:00.000Z",
})

test("turns Managed Payments off so the price stays what the parent agreed to", () => {
  assert.deepEqual(params.managed_payments, { enabled: false })
})

test("starts a 30 day trial subscription tied to the family", () => {
  assert.equal(params.mode, "subscription")
  assert.equal(params.customer, "cus_test")
  assert.equal(params.client_reference_id, "family-1")
  assert.deepEqual(params.line_items, [{ price: "price_test", quantity: 1 }])
  assert.equal(params.subscription_data?.trial_period_days, 30)
})

test("records consent and returns the parent to the billing pages", () => {
  assert.deepEqual(params.metadata, { family_id: "family-1", billing_consent_at: "2026-01-01T00:00:00.000Z" })
  assert.equal(params.success_url, "https://example.test/parent/billing/success?session_id={CHECKOUT_SESSION_ID}")
  assert.equal(params.cancel_url, "https://example.test/parent/billing?checkout=cancelled")
})
