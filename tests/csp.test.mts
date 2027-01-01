import test from "node:test"
import assert from "node:assert/strict"

import { buildCsp, withCspRequestHeaders } from "../src/lib/csp.ts"

test("passes the policy to Next.js on the request so it can nonce its scripts", () => {
  const original = new Headers({ cookie: "a=1" })
  const headers = withCspRequestHeaders(original, "abc123")

  assert.equal(headers.get("content-security-policy"), buildCsp("abc123"))
  assert.equal(headers.get("x-nonce"), "abc123")
  assert.equal(headers.get("cookie"), "a=1")
  assert.equal(original.get("x-nonce"), null)
})

function directive(policy: string, name: string): string | undefined {
  return policy.split("; ").find((part) => part.startsWith(`${name} `))
}

test("allows inline style attributes by keeping nonces out of style-src", () => {
  // A nonce or hash in the list makes browsers ignore 'unsafe-inline'.
  assert.equal(directive(buildCsp("abc123"), "style-src"), "style-src 'self' 'unsafe-inline'")
})

test("keeps scripts restricted to the request nonce", () => {
  assert.equal(directive(buildCsp("abc123"), "script-src"), "script-src 'self' 'nonce-abc123'")
})
