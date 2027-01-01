"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { acceptTerms } from "@/app/actions/consent"

export function ConsentNotice() {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError(null)
    startTransition(async () => {
      try {
        const result = await acceptTerms(formData)
        setError(result.error)
      } catch {
        setError("Something went wrong. Please try again.")
      }
    })
  }

  return (
    <section aria-labelledby="consent-title" className="mb-6 rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">
      <h2 id="consent-title" className="text-lg font-black text-slate-800">One step before adding children</h2>
      <p className="mt-1 text-sm font-medium text-slate-600">
        Please read our{" "}
        <Link href="/terms" target="_blank" className="underline hover:text-slate-800">Terms</Link>
        {" "}and{" "}
        <Link href="/privacy" target="_blank" className="underline hover:text-slate-800">Privacy Policy</Link>
        , including how we handle your child&apos;s information.
      </p>
      <form method="post" onSubmit={handleSubmit} className="mt-3 space-y-3">
        <label className="flex items-start gap-3 text-sm font-bold text-slate-700">
          <input type="checkbox" name="accepted" required className="mt-0.5 h-5 w-5 shrink-0 accent-violet-600" />
          I am the parent or legal guardian, and I agree to the Terms and Privacy Policy.
        </label>
        {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
        <Button type="submit" disabled={isPending}>{isPending ? "Saving…" : "I agree"}</Button>
      </form>
    </section>
  )
}
