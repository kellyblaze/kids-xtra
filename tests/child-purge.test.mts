import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import { purgeExpiredChildren, type ChildPurgeStore } from "../src/lib/child-purge.ts"

function fakeStore(overrides: Partial<ChildPurgeStore> = {}) {
  const calls: string[] = []
  const store: ChildPurgeStore = {
    findExpired: async () => [{ id: "kid-1", familyId: "fam" }],
    listPhotos: async () => ["fam/kid-1/a.jpg"],
    recordedPhotos: async () => ["fam/kid-1/a.jpg", "fam/old.png", "other/kid-9/x.jpg"],
    removePhotos: async (paths) => void calls.push(`photos ${paths.join(",")}`),
    removePushRecipients: async (id) => void calls.push(`push ${id}`),
    removeActivity: async (id) => void calls.push(`activity ${id}`),
    deleteChild: async (id) => void calls.push(`child ${id}`),
    ...overrides,
  }
  return { store, calls }
}

test("removes the child's photos, reminders and activity before the record", async () => {
  const { store, calls } = fakeStore()
  assert.deepEqual(await purgeExpiredChildren(store, "cutoff"), { deleted: 1, failures: [] })
  // Another family's file is never touched, and duplicates are removed once.
  assert.deepEqual(calls, ["photos fam/kid-1/a.jpg,fam/old.png", "push kid-1", "activity kid-1", "child kid-1"])
})

test("keeps the child record when photos cannot be removed, so the next run retries", async () => {
  const { store, calls } = fakeStore({
    removePhotos: async () => { throw new Error("storage down") },
  })
  assert.deepEqual(await purgeExpiredChildren(store, "cutoff"), { deleted: 0, failures: ["storage down"] })
  assert.deepEqual(calls, [])
})

test("one failing child does not stop the others", async () => {
  const { store } = fakeStore({
    findExpired: async () => [{ id: "bad", familyId: "fam" }, { id: "good", familyId: "fam" }],
    removeActivity: async (id) => { if (id === "bad") throw new Error("nope") },
  })
  assert.deepEqual(await purgeExpiredChildren(store, "cutoff"), { deleted: 1, failures: ["nope"] })
})

test("removing a child starts the deletion clock and says so", () => {
  const actions = readFileSync("src/app/actions/child-actions.ts", "utf8")
  assert.match(actions, /is_active: false, deleted_at: /)
  const button = readFileSync("src/components/parent/DeleteChildButton.tsx", "utf8")
  assert.match(button, /permanently deleted within 90 days/)
  assert.doesNotMatch(button, /history will be kept/)
})
