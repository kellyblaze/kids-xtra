import test from "node:test"
import assert from "node:assert/strict"

import { buildCsp } from "../src/lib/csp.ts"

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
