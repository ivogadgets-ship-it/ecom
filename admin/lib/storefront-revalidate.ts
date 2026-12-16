export type StorefrontCacheTag = 'catalog' | 'settings'

/**
 * Ask the storefront to drop its cached catalogue/settings pages after an admin change.
 * Needs STOREFRONT_URL (or NEXT_PUBLIC_SITE_URL) and REVALIDATE_SECRET; silently skipped
 * when either is missing. Never throws: a failed refresh only means the storefront
 * catches up on its normal 5-minute revalidation.
 */
export async function revalidateStorefront(tags: StorefrontCacheTag[] = ['catalog']) {
  const baseUrl = process.env.STOREFRONT_URL || process.env.NEXT_PUBLIC_SITE_URL
  const secret = process.env.REVALIDATE_SECRET
  if (!baseUrl || !secret) return

  try {
    const response = await fetch(new URL('/api/revalidate', baseUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify({ tags }),
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) {
      console.error(`Storefront revalidation failed: HTTP ${response.status}`)
    }
  } catch (error) {
    console.error('Storefront revalidation failed:', error)
  }
}
