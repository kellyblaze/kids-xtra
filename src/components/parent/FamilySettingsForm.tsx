"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { updateFamilySettings, regenerateFamilyCode } from "@/app/actions/family-actions"

interface Props {
  familyName: string
  displayName: string
  email: string
  familyCode: string
  timezone: string
  quietStart: string
  quietEnd: string
  parentOverdueNotifications: boolean
}

const TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
] as const

export function FamilySettingsForm({
  familyName,
  displayName,
  email,
  familyCode: initialCode,
  timezone,
  quietStart,
  quietEnd,
  parentOverdueNotifications,
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentCode, setCurrentCode] = useState(initialCode)
  const [codeRotating, setCodeRotating] = useState(false)
  const [codeSuccess, setCodeSuccess] = useState(false)

  function handleSubmit(formData: FormData) {
    setSuccess(false)
    setError(null)
    startTransition(async () => {
      const result = await updateFamilySettings(formData)
      if (result?.error) setError(result.error)
      else setSuccess(true)
    })
  }

  function rotateCode() {
    setCodeRotating(true)
    setCodeSuccess(false)
    startTransition(async () => {
      const result = await regenerateFamilyCode()
      if (result?.error) setError(result.error)
      else if (result?.code) { setCurrentCode(result.code); setCodeSuccess(true) }
      setCodeRotating(false)
    })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Family code</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Kids use this code to log in. Share it with your children.</p>
          <div className="flex items-center gap-3">
            <code className="flex-1 bg-slate-100 rounded-lg px-4 py-2 text-2xl font-black tracking-widest text-slate-800 text-center border-2 border-slate-200">
              {currentCode}
            </code>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={rotateCode}
              disabled={codeRotating}
              className="shrink-0"
            >
              {codeRotating ? "Rotating…" : "Regenerate"}
            </Button>
          </div>
          {codeSuccess && (
            <p className="text-xs text-amber-700 font-medium">
              ⚠️ Code changed. Kids will need the new code to log in next time.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Family details</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="family_name">Family name</Label>
              <Input
                id="family_name"
                name="family_name"
                defaultValue={familyName}
                placeholder="e.g. The Smiths"
                required
              />
            </div>

            <div className="border-t pt-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold">Mission reminders</h3>
                <p className="text-xs text-muted-foreground">Times are scheduled in your family timezone and stay quiet overnight.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timezone">Family timezone</Label>
                <Input
                  id="timezone"
                  name="timezone"
                  defaultValue={timezone}
                  list="family-timezones"
                  placeholder="America/New_York"
                  required
                />
                <datalist id="family-timezones">
                  {TIMEZONES.map((zone) => (
                    <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reminder_quiet_start">Quiet from</Label>
                  <Input id="reminder_quiet_start" name="reminder_quiet_start" type="time" defaultValue={quietStart} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reminder_quiet_end">Quiet until</Label>
                  <Input id="reminder_quiet_end" name="reminder_quiet_end" type="time" defaultValue={quietEnd} required />
                </div>
              </div>
              <label className="flex items-center gap-3 rounded-lg border p-3 text-sm font-medium">
                <input
                  type="checkbox"
                  name="parent_overdue_notifications"
                  value="true"
                  defaultChecked={parentOverdueNotifications}
                  className="size-4 accent-violet-600"
                />
                Tell parents when a reminded Mission is still waiting
              </label>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="display_name">Your name (optional)</Label>
              <Input
                id="display_name"
                name="display_name"
                defaultValue={displayName}
                placeholder="e.g. Jane"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={email} disabled className="bg-muted" readOnly />
              <p className="text-xs text-muted-foreground">Email cannot be changed here.</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
            {success && <p className="text-sm text-emerald-600">Settings saved.</p>}

            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
