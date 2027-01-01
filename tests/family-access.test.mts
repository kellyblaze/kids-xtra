import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import { generateFamilyCode } from "../src/lib/family-code.ts"
import { kidPinLimits, rateLimitBucket } from "../src/lib/kid-login-limits.ts"

test("new family codes are 8 unambiguous characters", () => {
  const codes = Array.from({ length: 500 }, () => generateFamilyCode())
  for (const code of codes) assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/)
  assert.equal(new Set(codes).size, codes.length)
})

test("every place that issues a family code uses the shared generator", () => {
  for (const file of ["auth.ts", "setup.ts", "family-actions.ts"]) {
    const source = readFileSync(`src/app/actions/${file}`, "utf8")
    assert.match(source, /generateFamilyCode\(\)/, file)
    assert.doesNotMatch(source, /Math\.random|% 36/, file)
  }
})

test("PIN guesses for one child are limited across all internet addresses", () => {
  const everyone = kidPinLimits("ABCD2345", "child-1").filter((limit) => limit.everyAddress)
  assert.equal(everyone.length, 1)

  const [limit] = everyone
  assert.equal(rateLimitBucket(limit, "1.1.1.1"), rateLimitBucket(limit, "2.2.2.2"))
  assert.equal(limit.maxAttempts, 10)
  // The block must outlast the window, or a persistent guesser keeps a child locked out.
  assert.ok(limit.blockSeconds >= limit.windowSeconds)
})

test("the per-address limits still count each address separately", () => {
  for (const limit of kidPinLimits("ABCD2345", "child-1").filter((item) => !item.everyAddress)) {
    assert.notEqual(rateLimitBucket(limit, "1.1.1.1"), rateLimitBucket(limit, "2.2.2.2"))
  }
})
