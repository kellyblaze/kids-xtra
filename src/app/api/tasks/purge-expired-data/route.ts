import { NextRequest, NextResponse } from "next/server"
import { authorizeCronRequest } from "@/lib/cron-auth"
import { createAdminClient } from "@/lib/supabase/admin"
import { purgeExpiredChildren } from "@/lib/child-purge"
import { supabaseChildPurgeStore } from "@/lib/child-purge-store"
import { logger } from "@/lib/logger"

// The privacy policy promises removal within 90 days, and the job runs once a day.
const CHILD_RETENTION_DAYS = 89
const ACTIVITY_LOG_RETENTION_DAYS = 365

export async function GET(request: NextRequest) {
  const authError = authorizeCronRequest(request)
  if (authError) return authError

  const admin = createAdminClient()
  const results: Record<string, number | string> = {}

  // Hard-delete removed child profiles and their data (COPPA §312.10)
  const childCutoff = new Date(Date.now() - CHILD_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()
  try {
    const { deleted, failures } = await purgeExpiredChildren(supabaseChildPurgeStore(admin), childCutoff)
    results.childProfilesDeleted = deleted
    if (failures.length > 0) {
      results.childProfilesError = failures.join("; ")
      logger.error("child_purge_failed", { failed: failures.length, error: failures[0] })
    }
  } catch (err) {
    results.childProfilesError = err instanceof Error ? err.message : String(err)
    logger.error("child_purge_failed", { error: results.childProfilesError })
  }

  // Purge activity_logs older than 1 year
  const logCutoff = new Date(Date.now() - ACTIVITY_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { error: logError, count: logsDeleted } = await admin
    .from("activity_logs")
    .delete({ count: "exact" })
    .lt("created_at", logCutoff)

  results.activityLogsDeleted = logError ? `error: ${logError.message}` : (logsDeleted ?? 0)

  return NextResponse.json({ ok: true, results })
}
