"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"
import { acceptParentalConsent } from "@/lib/parental-consent"

export async function acceptTerms(formData: FormData): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Please log in again." }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from("parent_profiles")
    .select("family_id")
    .eq("id", user.id)
    .single()
  if (!profile) return { error: "We could not find your family. Please log in again." }

  const accepted = formData.get("accepted") === "on"
  const result = await acceptParentalConsent(admin, { familyId: profile.family_id, parentId: user.id, accepted })
  if (result.error) {
    if (!accepted) return result
    logger.error("parental_consent_not_saved", { familyId: profile.family_id, error: result.error })
    return { error: "Could not save your agreement. Please try again." }
  }

  revalidatePath("/parent", "layout")
  return { error: null }
}
