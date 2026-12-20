import { NextResponse } from 'next/server'
import { getCurrentAccess } from '@/lib/auth'
import { getOrder } from '@/lib/actions/order-actions'
import { getSettings } from '@/lib/actions/settings-actions'
import {
  renderBulkOrdersPdf,
  type BulkPrintOrder,
  type BulkPrintType,
} from '@/lib/server/bulk-print-pdf'

export const runtime = 'nodejs'

const VALID_TYPES = new Set<BulkPrintType>(['invoices', 'labels', 'packing-slips'])
const MAX_BATCH_SIZE = 100
const FETCH_CONCURRENCY = 8

function isValidUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

async function fetchOrdersInBatches(ids: string[]): Promise<BulkPrintOrder[]> {
  const results: Array<BulkPrintOrder | null> = new Array(ids.length).fill(null)

  for (let start = 0; start < ids.length; start += FETCH_CONCURRENCY) {
    const slice = ids.slice(start, start + FETCH_CONCURRENCY)
    const fetched = await Promise.all(
      slice.map(async (id) => {
        try {
          const order = await getOrder(id)
          return order ? (order as unknown as BulkPrintOrder) : null
        } catch (err) {
          console.error(`Bulk print failed to fetch order ${id}`, err)
          return null
        }
      })
    )

    fetched.forEach((order, offset) => {
      results[start + offset] = order
    })
  }

  return results.filter((order): order is BulkPrintOrder => order !== null)
}

export async function GET(request: Request) {
  const access = await getCurrentAccess()

  if (!access.user || !access.profile?.is_active) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const hasAccess =
    access.permissions.includes('manage_orders') || access.permissions.includes('access_pos')
  if (!hasAccess) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const url = new URL(request.url)
  const rawType = (url.searchParams.get('type') || 'invoices').trim().toLowerCase()
  const type: BulkPrintType = VALID_TYPES.has(rawType as BulkPrintType)
    ? (rawType as BulkPrintType)
    : 'invoices'

  const rawIds = url.searchParams.get('ids') || ''
  const ids = Array.from(
    new Set(
      rawIds
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && isValidUuid(id))
    )
  )

  if (ids.length === 0) {
    return NextResponse.json({ error: 'Select at least one valid order.' }, { status: 400 })
  }

  if (ids.length > MAX_BATCH_SIZE) {
    return NextResponse.json(
      { error: `Maximum ${MAX_BATCH_SIZE} orders can be printed in one batch.` },
      { status: 400 }
    )
  }

  const disposition = url.searchParams.get('disposition') === 'attachment' ? 'attachment' : 'inline'

  try {
    const [orders, settings] = await Promise.all([
      fetchOrdersInBatches(ids),
      getSettings(),
    ])

    if (orders.length === 0) {
      return NextResponse.json({ error: 'No matching orders found.' }, { status: 404 })
    }

    const pdf = await renderBulkOrdersPdf({
      orders,
      settings,
      type,
    })

    const storeSlug = (settings?.store_name || 'gadget-ivo')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const dateStamp = new Date().toISOString().slice(0, 10)
    const fileName = `${storeSlug}-${type}-${orders.length}-orders-${dateStamp}.pdf`

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${fileName}"`,
        'Cache-Control': 'no-store',
        'X-Orders-Count': String(orders.length),
      },
    })
  } catch (err) {
    console.error('Bulk print PDF generation error', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to generate bulk print PDF.' },
      { status: 500 }
    )
  }
}
