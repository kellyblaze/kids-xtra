import test from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { readFileSync } from "node:fs"

import { checkSentrySignature } from "../src/lib/sentry-signature.ts"
import { sendAlert } from "../src/lib/alerts.ts"

const secret = "test-secret"
const body = '{"action":"created"}'
const signed = createHmac("sha256", secret).update(body).digest("hex")

test("accepts only a body signed with the shared secret", async () => {
  assert.equal(await checkSentrySignature(body, signed, secret), "ok")
  assert.equal(await checkSentrySignature(`${body} `, signed, secret), "invalid")
  assert.equal(await checkSentrySignature(body, "00".repeat(32), secret), "invalid")
  assert.equal(await checkSentrySignature(body, null, secret), "invalid")
})

test("refuses everything when no secret is configured", async () => {
  assert.equal(await checkSentrySignature(body, signed, undefined), "unconfigured")
})

test("the webhook checks the signature before reading the payload", () => {
  const route = readFileSync("src/app/api/webhooks/sentry/route.ts", "utf8")
  assert.ok(route.indexOf("checkSentrySignature(") > -1)
  assert.ok(route.indexOf("checkSentrySignature(") < route.indexOf("JSON.parse("))
})

test("alert emails do not render markup from the incoming issue", async (t) => {
  process.env.RESEND_API_KEY = "re_test"
  process.env.ALERT_EMAIL = "ops@example.test"
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response("{}"))

  const markup = '<a href="https://evil.test">reset</a>'
  await sendAlert({
    severity: "P1", title: markup, service: "app", summary: "s",
    firstSeen: markup, latestSeen: markup, count: 1, fingerprint: markup,
  })

  const sent = JSON.parse(String(fetchMock.mock.calls[0].arguments[1]?.body)) as { html: string }
  assert.doesNotMatch(sent.html, /<a href/)
})
