import "server-only"

import type { createAdminClient } from "@/lib/supabase/admin"
import { CHORE_PHOTO_BUCKET } from "@/lib/chore-photos"
import type { ChildPurgeStore } from "@/lib/child-purge"

const PAGE_SIZE = 100

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

export function supabaseChildPurgeStore(admin: ReturnType<typeof createAdminClient>): ChildPurgeStore {
  const photos = () => admin.storage.from(CHORE_PHOTO_BUCKET)

  return {
    async findExpired(cutoff) {
      const { data, error } = await admin
        .from("child_profiles")
        .select("id, family_id")
        .not("deleted_at", "is", null)
        .lt("deleted_at", cutoff)
      check(error)
      return (data ?? []).map((row) => ({ id: row.id as string, familyId: row.family_id as string }))
    },
    async listPhotos(folder) {
      const paths: string[] = []
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await photos().list(folder, { limit: PAGE_SIZE, offset })
        check(error)
        paths.push(...(data ?? []).map((file) => `${folder}/${file.name}`))
        if ((data?.length ?? 0) < PAGE_SIZE) return paths
      }
    },
    async recordedPhotos(childId) {
      const { data, error } = await admin
        .from("chore_completions")
        .select("photo_url")
        .eq("child_id", childId)
        .not("photo_url", "is", null)
      check(error)
      return (data ?? []).map((row) => row.photo_url as string)
    },
    async removePhotos(paths) {
      check((await photos().remove(paths)).error)
    },
    async removePushRecipients(childId) {
      check((await admin.from("push_subscription_recipients").delete().eq("recipient_id", childId)).error)
    },
    async removeActivity(childId) {
      check((await admin.from("activity_logs").delete().eq("child_id", childId)).error)
    },
    async deleteChild(childId) {
      check((await admin.from("child_profiles").delete().eq("id", childId)).error)
    },
  }
}
