import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { revalidateTag } from 'next/cache';
import { CATALOG_TAG, SETTINGS_TAG } from '@/lib/server/catalog';

/**
 * On-demand cache refresh, called by the admin after it changes products,
 * categories, banners or store settings.
 *
 *   POST /api/revalidate
 *   Header: x-revalidate-secret: <REVALIDATE_SECRET>
 *   Body (optional): { "tags": ["catalog", "settings"] }
 */
const ALLOWED_TAGS = new Set([CATALOG_TAG, SETTINGS_TAG]);

function isAuthorized(provided: string | null) {
  const expected = process.env.REVALIDATE_SECRET;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request.headers.get('x-revalidate-secret'))) {
    return Response.json({ revalidated: false, message: 'Unauthorized' }, { status: 401 });
  }

  let requested: unknown = undefined;
  try {
    requested = (await request.json())?.tags;
  } catch {
    // No body: refresh everything.
  }

  const tags = Array.isArray(requested)
    ? requested.filter((tag): tag is string => typeof tag === 'string' && ALLOWED_TAGS.has(tag))
    : [...ALLOWED_TAGS];

  // External caller: expire immediately so the next visitor sees the change.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  return Response.json({ revalidated: true, tags, now: Date.now() });
}
