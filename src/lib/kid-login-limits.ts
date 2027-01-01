export interface RateLimitOptions {
  action: string
  subject?: string
  maxAttempts: number
  windowSeconds: number
  blockSeconds: number
  /** Count attempts from all internet addresses together. */
  everyAddress?: boolean
}

export function rateLimitBucket(limit: RateLimitOptions, clientAddress: string): string {
  const address = limit.everyAddress ? "*" : clientAddress
  return `${limit.action}:${address}:${limit.subject ?? ""}`
}

export function kidPinLimits(familyCode: string, childId: string): RateLimitOptions[] {
  const subject = `${familyCode}:${childId}`
  return [
    // A 4-digit PIN has 10,000 values; this caps guessing even from many addresses.
    { action: "kid-pin-child-total", subject, everyAddress: true, maxAttempts: 10, windowSeconds: 3600, blockSeconds: 3600 },
    { action: "kid-pin-address", maxAttempts: 20, windowSeconds: 15 * 60, blockSeconds: 30 * 60 },
    { action: "kid-pin-child", subject, maxAttempts: 5, windowSeconds: 15 * 60, blockSeconds: 30 * 60 },
  ]
}
