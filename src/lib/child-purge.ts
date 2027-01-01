import { isAuthorizedChorePhotoPath, normalizeStoredChorePhotoPath } from "@/lib/chore-photos"

export interface ExpiredChild {
  id: string
  familyId: string
}

export interface ChildPurgeStore {
  findExpired(cutoff: string): Promise<ExpiredChild[]>
  listPhotos(folder: string): Promise<string[]>
  recordedPhotos(childId: string): Promise<string[]>
  removePhotos(paths: string[]): Promise<void>
  removePushRecipients(childId: string): Promise<void>
  removeActivity(childId: string): Promise<void>
  deleteChild(childId: string): Promise<void>
}

export interface PurgeResult {
  deleted: number
  failures: string[]
}

async function purgeChild(store: ChildPurgeStore, { id, familyId }: ExpiredChild): Promise<void> {
  const [inFolder, recorded] = await Promise.all([
    store.listPhotos(`${familyId}/${id}`),
    store.recordedPhotos(id),
  ])
  const paths = [...new Set([...inFolder, ...recorded.map(normalizeStoredChorePhotoPath)])]
    .filter((path): path is string => path !== null && isAuthorizedChorePhotoPath(path, familyId))

  // The record goes last: while it exists, a failed run is retried the next day.
  if (paths.length > 0) await store.removePhotos(paths)
  await store.removePushRecipients(id)
  await store.removeActivity(id)
  await store.deleteChild(id)
}

export async function purgeExpiredChildren(store: ChildPurgeStore, cutoff: string): Promise<PurgeResult> {
  let deleted = 0
  const failures: string[] = []
  for (const child of await store.findExpired(cutoff)) {
    try {
      await purgeChild(store, child)
      deleted += 1
    } catch (error) {
      failures.push(error instanceof Error ? error.message : String(error))
    }
  }
  return { deleted, failures }
}
