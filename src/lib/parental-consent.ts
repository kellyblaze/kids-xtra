export const CONSENT_POLICY_VERSION = "2026-11"

interface WriteResult {
  error: { code?: string; message: string } | null
}

export interface ConsentStore {
  from(table: string): {
    insert(row: Record<string, string>): PromiseLike<WriteResult>
    update(values: Record<string, boolean>): { eq(column: string, value: string): PromiseLike<WriteResult> }
  }
}

const DUPLICATE_ROW = "23505"

// For a parent agreeing after signup: nothing is recorded without an explicit tick.
export async function acceptParentalConsent(
  admin: ConsentStore,
  { familyId, parentId, accepted }: { familyId: string; parentId: string; accepted: boolean },
): Promise<{ error: string | null }> {
  if (!accepted) return { error: "Please tick the box to agree." }
  return recordParentalConsent(admin, { familyId, parentId })
}

// The family is only marked as consented once the record itself is saved.
export async function recordParentalConsent(
  admin: ConsentStore,
  { familyId, parentId }: { familyId: string; parentId: string },
): Promise<{ error: string | null }> {
  const inserted = await admin.from("parental_consents").insert({
    family_id: familyId,
    parent_user_id: parentId,
    consent_method: "terms_acceptance",
    policy_version: CONSENT_POLICY_VERSION,
  })
  if (inserted.error && inserted.error.code !== DUPLICATE_ROW) {
    return { error: inserted.error.message }
  }

  const marked = await admin.from("families").update({ consent_recorded: true }).eq("id", familyId)
  return { error: marked.error?.message ?? null }
}
