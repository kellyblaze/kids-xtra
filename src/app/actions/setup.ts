"use server"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { redirect } from "next/navigation"
import { generateFamilyCode } from "@/lib/family-code"
import { logger } from "@/lib/logger"
import { recordParentalConsent } from "@/lib/parental-consent"

export async function completeSetup(formData: FormData) {
  const displayName = (formData.get("displayName") as string)?.trim()
  const familyName = (formData.get("familyName") as string)?.trim()

  if (!displayName || !familyName) {
    return { error: "Please fill in all fields." }
  }

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { error: "Not signed in. Please log in first." }

    const admin = createAdminClient()

    // Check if profile already exists (idempotent)
    const { data: existing } = await admin
      .from("parent_profiles")
      .select("family_id")
      .eq("id", user.id)
      .maybeSingle()

    if (!existing) {
      const familyCode = generateFamilyCode()
      const { data: family, error: familyError } = await admin
        .from("families")
        .insert({ name: familyName, family_code: familyCode, subscription_status: "incomplete" })
        .select()
        .single()

      if (familyError || !family) {
        return { error: `Family insert failed: ${familyError?.message ?? "unknown error"} (code: ${familyError?.code})` }
      }

      const { error: profileError } = await admin.from("parent_profiles").insert({
        id: user.id,
        family_id: family.id,
        role: "primary_parent",
        display_name: displayName,
      })

      if (profileError) {
        return { error: "Could not save profile. Please try again." }
      }

      await admin.from("family_settings").insert({ family_id: family.id })

      const consent = await recordParentalConsent(admin, { familyId: family.id, parentId: user.id })
      if (consent.error) logger.error("parental_consent_not_saved", { familyId: family.id, error: consent.error })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error"
    return { error: message }
  }

  redirect("/parent/billing")
}
