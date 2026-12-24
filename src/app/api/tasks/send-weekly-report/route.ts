import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authorizeCronRequest } from "@/lib/cron-auth";
import { parseOnboardingState } from "@/lib/onboarding";
import { summarizeWeeklyChild } from "@/lib/weekly-report";
import { hasSubscriptionAccess } from "@/lib/stripe";

export const maxDuration = 300;

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]!,
  );
}

export async function GET(request: NextRequest) {
  const authError = authorizeCronRequest(request);
  if (authError) return authError;

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ success: false, error: "RESEND_API_KEY not configured" }, { status: 500 });
  }

  try {
    const supabase = createAdminClient();

    const { data: families } = await supabase
      .from("families")
      .select("id, name, settings, subscription_status");

    if (!families || families.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No families to process",
      });
    }

    const results = {
      total: families.length,
      sent: 0,
      failed: 0,
    };

    for (const family of families) {
      if (!hasSubscriptionAccess(family.subscription_status)) continue;
      if (!parseOnboardingState(family.settings).preferences.weeklyReport)
        continue;

      const sevenDaysAgo = new Date(
        new Date().getTime() - 7 * 24 * 60 * 60 * 1000,
      ).toISOString();
      const [
        { data: parents },
        { data: activities },
        { data: children },
        { data: streaks },
        { data: transactions },
      ] = await Promise.all([
        supabase
          .from("parent_profiles")
          .select("id, display_name")
          .eq("family_id", family.id),
        supabase
          .from("activity_logs")
          .select("child_id, event_type, metadata")
          .eq("family_id", family.id)
          .gte("created_at", sevenDaysAgo),
        supabase
          .from("child_profiles")
          .select("id, name, level, xp_total")
          .eq("family_id", family.id)
          .eq("is_active", true),
        supabase
          .from("child_streaks")
          .select("child_id, current_streak")
          .eq("family_id", family.id),
        supabase
          .from("credit_transactions")
          .select("child_id, amount")
          .eq("family_id", family.id)
          .gte("created_at", sevenDaysAgo),
      ]);

      if (!parents || parents.length === 0) continue;

      const summaries = (children ?? []).map((child) => {
        const streak = streaks?.find((item) => item.child_id === child.id)
        return summarizeWeeklyChild({
          childId: child.id,
          childName: child.name,
          level: child.level ?? 1,
          xpTotal: child.xp_total ?? 0,
          currentStreak: streak?.current_streak ?? 0,
          activities: (activities ?? [])
            .filter((activity) => activity.child_id === child.id)
            .map((activity) => ({
              event_type: activity.event_type,
              metadata: activity.metadata as Record<string, string> | null,
            })),
          transactions: (transactions ?? [])
            .filter((transaction) => transaction.child_id === child.id)
            .map((transaction) => ({ amount: transaction.amount ?? 0 })),
        })
      });

      const today = new Date();
      const weekStart = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      const dateRange = `${weekStart.toLocaleDateString()} - ${today.toLocaleDateString()}`;

      const htmlBody = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; }
      .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 2rem; border-radius: 8px 8px 0 0; text-align: center; }
      .header h1 { margin: 0; font-size: 24px; }
      .header p { margin: 0.5rem 0 0 0; font-size: 14px; opacity: 0.9; }
      .content { background: #f9fafb; padding: 2rem; }
      .child-card { background: white; padding: 1.5rem; margin-bottom: 1rem; border-radius: 8px; border-left: 4px solid #667eea; }
      .child-name { font-size: 18px; font-weight: 600; margin-bottom: 0.5rem; }
      .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1rem; }
      .stat { background: #f0f4ff; padding: 1rem; border-radius: 6px; text-align: center; }
      .stat-number { font-size: 24px; font-weight: 700; color: #667eea; }
      .stat-label { font-size: 12px; color: #666; margin-top: 0.25rem; text-transform: uppercase; }
      .footer { background: #f0f4ff; padding: 2rem; border-radius: 0 0 8px 8px; text-align: center; font-size: 12px; color: #666; }
      .footer p { margin: 0.5rem 0; }
    </style>
  </head>
  <body>
    <div class="header">
      <h1>Weekly Report: ${escapeHtml(family.name || "Family")}</h1>
      <p>${dateRange}</p>
    </div>

    <div class="content">
      ${
        summaries.length === 0
          ? '<p style="text-align: center; color: #999;">No activity this week yet. Start with one simple Mission your child can complete today.</p>'
          : summaries
              .map(
                (s) => `
          <div class="child-card">
            <div class="child-name">${escapeHtml(s.childName)}</div>
            <p><strong>Biggest win:</strong> ${escapeHtml(s.biggestWin)}</p>
            <p><strong>Next step:</strong> ${escapeHtml(s.nextStep)}</p>
            <div class="stats">
              <div class="stat">
                <div class="stat-number">${s.missionsCompleted}</div>
                <div class="stat-label">Missions Done</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.creditsEarned}</div>
                <div class="stat-label">Credits Earned</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.creditsSaved}</div>
                <div class="stat-label">Credits Saved</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.creditsSpent}</div>
                <div class="stat-label">Credits Spent</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.currentStreak}</div>
                <div class="stat-label">Day Streak</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.rewardsRedeemed}</div>
                <div class="stat-label">Rewards Redeemed</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.level}</div>
                <div class="stat-label">Level</div>
              </div>
              <div class="stat">
                <div class="stat-number">${s.levelProgress}%</div>
                <div class="stat-label">Level Progress</div>
              </div>
            </div>
          </div>
        `,
              )
              .join("")
      }
    </div>

    <div class="footer">
      <p>Keep up the great work! 🎉</p>
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL || "https://www.kidsxtra.cc"}/parent/dashboard" style="color: #667eea; text-decoration: none;">View Dashboard</a></p>
      <p style="margin-top:1rem;font-size:11px;color:#aaa;">
        You're receiving this because weekly summaries are enabled in Kids Xtra.<br>
        <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://www.kidsxtra.cc"}/parent/settings" style="color:#aaa;">Turn off weekly emails</a>
      </p>
    </div>
  </body>
</html>
`;

      for (const parent of parents) {
        const { data: authUser } = await supabase.auth.admin.getUserById(parent.id);
        const parentEmail = authUser.user?.email;
        if (!parentEmail) continue;

        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "Kids Xtra <noreply@kidsxtra.cc>",
              to: parentEmail,
              subject: `${family.name || "Family"} - Weekly Activity Report`,
              html: htmlBody,
            }),
          });

          if (response.ok) {
            results.sent += 1;
          } else {
            const errorBody = await response.text().catch(() => "(unreadable)");
            console.error("resend_error", { status: response.status, body: errorBody, to: parentEmail });
            results.failed += 1;
          }
        } catch (err) {
          console.error("resend_fetch_error", { error: err instanceof Error ? err.message : String(err) });
          results.failed += 1;
        }
      }
    }

    return NextResponse.json({ success: true, results });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send reports",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
