import test from "node:test"
import assert from "node:assert/strict"

import { parseSourceCookie, readHeardFrom, sourceCookieValue } from "../src/lib/signup-source.ts"

test("captures the three utm values from a landing URL", () => {
  const value = sourceCookieValue(new URLSearchParams("utm_source=reddit&utm_medium=social&utm_campaign=launch&x=1"))

  assert.deepEqual(parseSourceCookie(value ?? undefined), {
    signup_utm_source: "reddit",
    signup_utm_medium: "social",
    signup_utm_campaign: "launch",
  })
})

test("sets no cookie when the URL has no utm values", () => {
  assert.equal(sourceCookieValue(new URLSearchParams("ref=abc")), null)
})

test("truncates long values", () => {
  const value = sourceCookieValue(new URLSearchParams({ utm_source: "a".repeat(500) }))

  assert.equal(parseSourceCookie(value ?? undefined).signup_utm_source?.length, 100)
})

test("ignores a missing or tampered cookie", () => {
  assert.deepEqual(parseSourceCookie(undefined), {})
  assert.deepEqual(parseSourceCookie("utm_other=1"), {})
})

test("accepts only listed answers for how the parent heard about us", () => {
  assert.equal(readHeardFrom("Reddit"), "Reddit")
  assert.equal(readHeardFrom("<script>"), null)
  assert.equal(readHeardFrom(null), null)
})
