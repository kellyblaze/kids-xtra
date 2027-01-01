import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import { acceptParentalConsent, recordParentalConsent } from "../src/lib/parental-consent.ts"

function fakeAdmin(insertError: { code?: string; message: string } | null) {
  const writes: string[] = []
  return {
    writes,
    from(table: string) {
      return {
        insert: async () => {
          writes.push(`insert ${table}`)
          return { error: insertError }
        },
        update: () => ({
          eq: async () => {
            writes.push(`update ${table}`)
            return { error: null }
          },
        }),
      }
    },
  }
}

const ids = { familyId: "family-1", parentId: "parent-1" }

test("records consent and then marks the family", async () => {
  const admin = fakeAdmin(null)
  assert.deepEqual(await recordParentalConsent(admin, ids), { error: null })
  assert.deepEqual(admin.writes, ["insert parental_consents", "update families"])
})

test("does not mark the family when the consent record cannot be saved", async () => {
  const admin = fakeAdmin({ message: "table missing" })
  assert.deepEqual(await recordParentalConsent(admin, ids), { error: "table missing" })
  assert.deepEqual(admin.writes, ["insert parental_consents"])
})

test("treats an existing consent record as recorded", async () => {
  const admin = fakeAdmin({ code: "23505", message: "duplicate" })
  assert.deepEqual(await recordParentalConsent(admin, ids), { error: null })
  assert.deepEqual(admin.writes, ["insert parental_consents", "update families"])
})

test("both signup paths record consent, and both pages say what is agreed to", () => {
  for (const action of ["src/app/actions/auth.ts", "src/app/actions/setup.ts"]) {
    assert.match(readFileSync(action, "utf8"), /await recordParentalConsent\(/, action)
  }
  for (const page of ["src/app/(auth)/signup/page.tsx", "src/app/setup/page.tsx"]) {
    const source = readFileSync(page, "utf8")
    assert.match(source, /href="\/terms"/, page)
    assert.match(source, /href="\/privacy"/, page)
  }
})

test("repair migration adds everything the live database is missing, additively", () => {
  const sql = readFileSync("supabase/migrations/0016_repair_missing_schema.sql", "utf8")
  assert.match(sql, /ADD COLUMN IF NOT EXISTS consent_recorded/)
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.parental_consents/)
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.incident_fingerprints/)
  assert.match(sql, /ADD COLUMN IF NOT EXISTS deleted_at/)
  assert.doesNotMatch(sql, /DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM/i)
})

test("records nothing unless the parent ticks the box", async () => {
  const admin = fakeAdmin(null)
  const result = await acceptParentalConsent(admin, { ...ids, accepted: false })
  assert.match(result.error ?? "", /tick the box/)
  assert.deepEqual(admin.writes, [])
})

test("records consent when the parent agrees", async () => {
  const admin = fakeAdmin(null)
  assert.deepEqual(await acceptParentalConsent(admin, { ...ids, accepted: true }), { error: null })
  assert.deepEqual(admin.writes, ["insert parental_consents", "update families"])
})

test("parent pages show the notice to families without consent", () => {
  const layout = readFileSync("src/app/(parent)/layout.tsx", "utf8")
  assert.match(layout, /subscription_status, consent_recorded/)
  assert.match(layout, /!family\.consent_recorded[\s\S]*<ConsentNotice/)
  const notice = readFileSync("src/components/parent/ConsentNotice.tsx", "utf8")
  assert.match(notice, /type="checkbox"/)
  assert.doesNotMatch(notice, /defaultChecked/)
  assert.match(notice, /href="\/terms"/)
  assert.match(notice, /href="\/privacy"/)
})
