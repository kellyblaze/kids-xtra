export type WebPushSubscriptionValue = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export function isValidPushSubscription(value: unknown): value is WebPushSubscriptionValue {
  if (!value || typeof value !== "object") return false;
  const subscription = value as Record<string, unknown>;
  const keys = subscription.keys as Record<string, unknown> | undefined;
  if (typeof subscription.endpoint !== "string" || subscription.endpoint.length > 2048) return false;
  try {
    if (new URL(subscription.endpoint).protocol !== "https:") return false;
  } catch {
    return false;
  }
  return typeof keys?.p256dh === "string"
    && keys.p256dh.length <= 512
    && typeof keys.auth === "string"
    && keys.auth.length <= 512;
}

export function getExpiredPushEndpoints(
  subscriptions: Array<{ endpoint: string }>,
  results: PromiseSettledResult<unknown>[],
): string[] {
  return results.flatMap((result, index) => {
    if (result.status !== "rejected") return [];
    const statusCode = (result.reason as { statusCode?: number } | null)?.statusCode;
    return statusCode === 404 || statusCode === 410
      ? [subscriptions[index].endpoint]
      : [];
  });
}
