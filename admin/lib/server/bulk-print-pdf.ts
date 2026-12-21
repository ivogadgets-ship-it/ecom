import PDFDocument from 'pdfkit'
import { normalizeInvoiceTemplate } from '@/lib/invoice-template'
import { BRAND, SHIPPING_FROM } from '@/lib/brand'

export type BulkPrintType = 'invoices' | 'labels' | 'packing-slips'

type AddressLike = Record<string, unknown> | null | undefined

export type BulkPrintOrderItem = {
  id: string
  title?: string | null
  variant_title?: string | null
  variant_options?: Array<{ name?: string | null; value?: string | null }> | null
  sku?: string | null
  quantity: number
  unit_price: number | string
  total_price: number | string
  product_variants?: {
    sku?: string | null
    title?: string | null
    products?: {
      title?: string | null
    } | null
  } | null
}

export type BulkPrintOrder = {
  id: string
  order_number?: number | string | null
  created_at: string
  status?: string | null
  payment_status?: string | null
  payment_method?: string | null
  sales_channel?: string | null
  currency?: string | null
  tracking_id?: string | null
  courier?: string | null
  notes?: string | null
  customer_name?: string | null
  customer_label?: string | null
  customer_email?: string | null
  customer_phone?: string | null
  guest_name?: string | null
  guest_email?: string | null
  guest_phone?: string | null
  shipping_address?: AddressLike
  billing_address?: AddressLike
  subtotal_amount?: number | string | null
  discount_amount?: number | string | null
  tax_amount?: number | string | null
  shipping_amount?: number | string | null
  total_amount?: number | string | null
  cod_advance_amount?: number | string | null
  cod_balance_amount?: number | string | null
  order_items?: BulkPrintOrderItem[] | null
}

export type BulkPrintSettings = {
  store_name?: string | null
  store_address?: string | null
  store_email?: string | null
  store_phone?: string | null
  store_currency?: string | null
  gstin?: string | null
  invoice_template?: unknown
} | null

function fmtMoney(amount: number | string | null | undefined) {
  const value = typeof amount === 'number' ? amount : Number(amount ?? 0)
  const safe = Number.isFinite(value) ? value : 0
  return `Rs.${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`
}

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

function fmtOrderNo(order: BulkPrintOrder) {
  return `#${order.order_number || order.id.slice(0, 8)}`
}

function fmtInvoiceNo(order: BulkPrintOrder) {
  const year = new Date(order.created_at).getFullYear()
  const num = String(order.order_number || order.id.slice(0, 6)).padStart(4, '0')
  return `INV-${year}-${num}`
}

function getCustomerName(order: BulkPrintOrder) {
  const label = order.customer_label
  if (order.customer_name?.trim()) return order.customer_name.trim()
  if (order.guest_name?.trim()) return order.guest_name.trim()
  if (label && label !== 'Guest Checkout' && label !== 'Walk-in POS') return label
  const addrName = order.shipping_address?.name || order.shipping_address?.full_name
  if (typeof addrName === 'string' && addrName.trim()) return addrName.trim()
  return 'Customer'
}

function getCustomerPhone(order: BulkPrintOrder) {
  if (order.customer_phone?.trim()) return order.customer_phone.trim()
  if (order.guest_phone?.trim()) return order.guest_phone.trim()
  const addrPhone = order.shipping_address?.phone
  if (typeof addrPhone === 'string' && addrPhone.trim()) return addrPhone.trim()
  return ''
}

function formatAddressLines(address: AddressLike): string[] {
  if (!address || typeof address !== 'object') return []
  const orderedKeys = [
    'line1',
    'address_line1',
    'address1',
    'line2',
    'address_line2',
    'address2',
    'landmark',
  ]
  const lines: string[] = []
  const seen = new Set<string>()

  const pushUnique = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      const clean = val.trim()
      if (!seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase())
        lines.push(clean)
      }
    }
  }

  for (const key of orderedKeys) pushUnique(address[key])

  const city = typeof address.city === 'string' ? address.city.trim() : ''
  const state = typeof address.state === 'string' ? address.state.trim() : ''
  const pin =
    typeof address.postal_code === 'string'
      ? address.postal_code.trim()
      : typeof address.pincode === 'string'
        ? address.pincode.trim()
        : typeof address.zip === 'string'
          ? address.zip.trim()
          : ''

  const cityStatePin = [city, state].filter(Boolean).join(', ') + (pin ? ` - ${pin}` : '')
  if (cityStatePin.trim()) lines.push(cityStatePin.trim())

  const country = typeof address.country === 'string' ? address.country.trim() : ''
  if (country && country.toLowerCase() !== 'india') lines.push(country)

  if (lines.length === 0) {
    for (const val of Object.values(address)) {
      pushUnique(val)
    }
  }

  return lines
}

function getItemTitle(item: BulkPrintOrderItem) {
  return item.product_variants?.products?.title || item.title || 'Item'
}

function getItemVariant(item: BulkPrintOrderItem) {
  const fromOptions = Array.isArray(item.variant_options)
    ? item.variant_options
        .map((opt) => [opt?.name?.trim(), opt?.value?.trim()].filter(Boolean).join(': '))
        .filter(Boolean)
        .join(' / ')
    : ''
  const raw = item.variant_title?.trim() || fromOptions || item.product_variants?.title?.trim() || ''
  return raw.toLowerCase() === 'default variant' ? '' : raw
}

function getItemSku(item: BulkPrintOrderItem) {
  return item.product_variants?.sku || item.sku || ''
}

function isCodOrder(order: BulkPrintOrder) {
  const codAdvance = Number(order.cod_advance_amount) || 0
  const codBalance = Number(order.cod_balance_amount) || 0
  return (
    codAdvance > 0 ||
    codBalance > 0 ||
    (order.payment_method || '').toUpperCase() === 'COD' ||
    order.payment_status === 'partially_paid'
  )
}

function resolveLogoPath(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs')
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as typeof import('path')
    const p = path.join(process.cwd(), 'public', 'logo.png')
    if (fs.existsSync(p)) return p
  } catch {
    // ignore
  }
  return null
}

function getStoreContext(settings: BulkPrintSettings) {
  return {
    storeName: settings?.store_name?.trim() || SHIPPING_FROM.businessName,
    storeAddress: settings?.store_address?.trim() || SHIPPING_FROM.formattedAddress,
    storeEmail: settings?.store_email?.trim() || BRAND.email,
    storePhone: settings?.store_phone?.trim() || SHIPPING_FROM.phone,
    fromName: SHIPPING_FROM.businessName,
    fromLine1: SHIPPING_FROM.addressLine1,
    fromLine2: SHIPPING_FROM.addressLine2,
    fromCityLine: `${SHIPPING_FROM.district}, ${SHIPPING_FROM.state} - ${SHIPPING_FROM.pincode}, ${SHIPPING_FROM.country}`,
    fromPhone: SHIPPING_FROM.phone,
    customerId: SHIPPING_FROM.customerId,
    gstin: settings?.gstin?.trim() || '',
    accentColor: normalizeInvoiceTemplate(settings?.invoice_template).accentColor || '#111827',
    logoPath: resolveLogoPath(),
  }
}

// ───────────────────────────────────────────────────────────────────────────
// 1. A4 BULK INVOICES
// ───────────────────────────────────────────────────────────────────────────

function renderSingleInvoicePage(
  doc: PDFKit.PDFDocument,
  order: BulkPrintOrder,
  store: ReturnType<typeof getStoreContext>,
  index: number
) {
  if (index > 0) doc.addPage({ size: 'A4', margin: 0 })

  const PW = doc.page.width
  const PH = doc.page.height
  const PAD = 38
  const CW = PW - PAD * 2
  const CR = PW - PAD

  const C_TEXT = '#111827'
  const C_MUTED = '#6b7280'
  const C_BORDER = '#e5e7eb'
  const C_SURFACE = '#f9fafb'

  doc.rect(0, 0, PW, PH).fill('#ffffff')

  let y = PAD

  // Top Header
  if (store.logoPath) {
    try {
      doc.image(store.logoPath, PAD, y, { width: 30 })
    } catch {
      // ignore
    }
  }
  const titleX = store.logoPath ? PAD + 38 : PAD
  doc.font('Helvetica-Bold').fontSize(16).fillColor(C_TEXT)
  doc.text(store.storeName, titleX, y + 2, { lineBreak: false })
  if (store.gstin) {
    doc.font('Helvetica').fontSize(7.5).fillColor(C_MUTED)
    doc.text(`GSTIN: ${store.gstin}`, titleX, y + 20, { lineBreak: false })
  }

  doc.font('Helvetica-Bold').fontSize(11).fillColor(store.accentColor)
  doc.text('TAX INVOICE', CR - 180, y, { width: 180, align: 'right', lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C_TEXT)
  doc.text(fmtInvoiceNo(order), CR - 180, y + 15, { width: 180, align: 'right', lineBreak: false })
  doc.font('Helvetica').fontSize(8.5).fillColor(C_MUTED)
  doc.text(`Order ${fmtOrderNo(order)}  •  ${fmtDate(order.created_at)}`, CR - 220, y + 28, {
    width: 220,
    align: 'right',
    lineBreak: false,
  })

  y += 50
  doc.moveTo(PAD, y).lineTo(CR, y).strokeColor(C_TEXT).lineWidth(1.2).stroke()
  y += 14

  // FROM / BILL TO Cards
  const colW = (CW - 14) / 2
  const leftX = PAD
  const rightX = PAD + colW + 14

  const customerName = getCustomerName(order)
  const customerPhone = getCustomerPhone(order)
  const shippingLines = formatAddressLines(order.shipping_address)
  const toLines = [
    order.customer_email || order.guest_email || '',
    customerPhone,
    ...shippingLines,
  ].filter(Boolean)

  const fromLines = [
    store.fromLine1,
    store.fromLine2,
    store.fromCityLine,
    `Ph: ${store.fromPhone}`,
    `Customer ID: ${store.customerId}`,
    store.storeEmail,
  ].filter(Boolean)

  doc.font('Helvetica').fontSize(8.5)
  const fromH = 38 + fromLines.reduce((h, line) => h + doc.heightOfString(line, { width: colW - 24 }) + 2, 0)
  const toH = 38 + toLines.reduce((h, line) => h + doc.heightOfString(line, { width: colW - 24 }) + 2, 0)
  const boxH = Math.max(88, fromH, toH)

  doc.roundedRect(leftX, y, colW, boxH, 6).fillAndStroke(C_SURFACE, C_BORDER)
  doc.roundedRect(rightX, y, colW, boxH, 6).fillAndStroke('#ffffff', C_BORDER)

  doc.font('Helvetica-Bold').fontSize(7).fillColor(C_MUTED)
  doc.text('SOLD BY', leftX + 12, y + 10, { characterSpacing: 0.8, lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(10).fillColor(C_TEXT)
  doc.text(store.storeName, leftX + 12, y + 22, { width: colW - 24, lineBreak: false })
  let fy = y + 36
  doc.font('Helvetica').fontSize(8.5).fillColor('#374151')
  for (const line of fromLines) {
    doc.text(line, leftX + 12, fy, { width: colW - 24 })
    fy = doc.y + 2
  }

  doc.font('Helvetica-Bold').fontSize(7).fillColor(C_MUTED)
  doc.text('BILL & SHIP TO', rightX + 12, y + 10, { characterSpacing: 0.8, lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(10).fillColor(C_TEXT)
  doc.text(customerName, rightX + 12, y + 22, { width: colW - 24, lineBreak: false })
  let ty = y + 36
  doc.font('Helvetica').fontSize(8.5).fillColor('#374151')
  for (const line of toLines) {
    doc.text(line, rightX + 12, ty, { width: colW - 24 })
    ty = doc.y + 2
  }

  y += boxH + 14

  // Meta strip
  const cod = isCodOrder(order)
  const paymentStatus = (order.payment_status || 'unpaid').replace(/_/g, ' ').toUpperCase()
  const paymentMethod = cod ? 'COD (Partial Advance)' : order.payment_method || 'Online'
  const metaText = [
    `Payment: ${paymentMethod}`,
    `Status: ${paymentStatus}`,
    order.tracking_id ? `Tracking: ${order.tracking_id}` : null,
  ]
    .filter(Boolean)
    .join('   |   ')

  doc.roundedRect(PAD, y, CW, 24, 5).fill(C_SURFACE)
  doc.font('Helvetica-Bold').fontSize(8).fillColor(C_TEXT)
  doc.text(metaText, PAD + 12, y + 8, { width: CW - 24, lineBreak: false })
  y += 38

  // Items Table Header
  const qtyW = 42
  const priceW = 84
  const amtW = 88
  const itemW = CW - qtyW - priceW - amtW - 12
  const qtyX = PAD + itemW + 4
  const priceX = qtyX + qtyW + 4
  const amtX = priceX + priceW + 4

  const drawTableHeader = () => {
    doc.rect(PAD, y, CW, 22).fill(C_TEXT)
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff')
    doc.text('ITEM DESCRIPTION', PAD + 8, y + 7, { width: itemW - 8, lineBreak: false })
    doc.text('QTY', qtyX, y + 7, { width: qtyW, align: 'center', lineBreak: false })
    doc.text('UNIT PRICE', priceX, y + 7, { width: priceW, align: 'right', lineBreak: false })
    doc.text('TOTAL', amtX, y + 7, { width: amtW - 8, align: 'right', lineBreak: false })
    y += 22
  }

  drawTableHeader()

  const items = order.order_items || []
  for (const item of items) {
    const title = getItemTitle(item)
    const meta = [getItemVariant(item), getItemSku(item) ? `SKU: ${getItemSku(item)}` : '']
      .filter(Boolean)
      .join(' • ')

    doc.font('Helvetica-Bold').fontSize(9)
    const titleH = doc.heightOfString(title, { width: itemW - 12 })
    doc.font('Helvetica').fontSize(7.5)
    const metaH = meta ? doc.heightOfString(meta, { width: itemW - 12 }) + 2 : 0
    const rowH = Math.max(28, titleH + metaH + 12)

    if (y + rowH > PH - PAD - 130) {
      doc.addPage({ size: 'A4', margin: 0 })
      doc.rect(0, 0, PW, PH).fill('#ffffff')
      y = PAD
      doc.font('Helvetica').fontSize(8).fillColor(C_MUTED)
      doc.text(`Invoice ${fmtInvoiceNo(order)} (continued)`, PAD, y, { lineBreak: false })
      y += 16
      drawTableHeader()
    }

    doc.font('Helvetica-Bold').fontSize(9).fillColor(C_TEXT)
    doc.text(title, PAD + 8, y + 6, { width: itemW - 12 })
    if (meta) {
      doc.font('Helvetica').fontSize(7.5).fillColor(C_MUTED)
      doc.text(meta, PAD + 8, y + 6 + titleH + 2, { width: itemW - 12 })
    }

    doc.font('Helvetica').fontSize(9).fillColor(C_TEXT)
    doc.text(String(item.quantity), qtyX, y + 6, { width: qtyW, align: 'center', lineBreak: false })
    doc.text(fmtMoney(item.unit_price), priceX, y + 6, { width: priceW, align: 'right', lineBreak: false })
    doc.font('Helvetica-Bold')
    doc.text(fmtMoney(item.total_price), amtX, y + 6, { width: amtW - 8, align: 'right', lineBreak: false })

    y += rowH
    doc.moveTo(PAD, y).lineTo(CR, y).strokeColor(C_BORDER).lineWidth(0.5).stroke()
  }

  y += 16

  // Totals
  const subtotal =
    Number(order.subtotal_amount) ||
    items.reduce((sum, item) => sum + Number(item.total_price ?? 0), 0)
  const discount = Number(order.discount_amount) || 0
  const tax = Number(order.tax_amount) || 0
  const shipping = Number(order.shipping_amount) || 0
  const grandTotal = Number(order.total_amount) || 0
  const codAdvance = Number(order.cod_advance_amount) || 0
  const codBalance = Number(order.cod_balance_amount) || 0

  const totX = CR - 230
  const drawTotalRow = (label: string, val: string, bold = false, color = '#374151') => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9).fillColor(color)
    doc.text(label, totX, y, { width: 130, align: 'left', lineBreak: false })
    doc.text(val, totX + 130, y, { width: 100, align: 'right', lineBreak: false })
    y += bold ? 20 : 15
  }

  drawTotalRow('Subtotal', fmtMoney(subtotal))
  if (discount > 0) drawTotalRow('Discount', `-${fmtMoney(discount)}`, false, '#dc2626')
  if (shipping > 0) drawTotalRow('Shipping', fmtMoney(shipping))
  if (tax > 0) drawTotalRow('Tax', fmtMoney(tax))
  doc.moveTo(totX, y).lineTo(CR, y).strokeColor(C_TEXT).lineWidth(0.8).stroke()
  y += 7
  drawTotalRow('Grand Total', fmtMoney(grandTotal), true, C_TEXT)

  if (cod && (codAdvance > 0 || codBalance > 0)) {
    if (codAdvance > 0) drawTotalRow('Advance Paid', `-${fmtMoney(codAdvance)}`, false, '#059669')
    drawTotalRow('Balance Due (COD)', fmtMoney(codBalance), true, '#b91c1c')
  }

  if (order.notes?.trim()) {
    y += 12
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(C_MUTED)
    doc.text('ORDER NOTES', PAD, y, { lineBreak: false })
    y += 12
    doc.font('Helvetica').fontSize(8.5).fillColor('#374151')
    doc.text(order.notes.trim(), PAD, y, { width: CW })
  }

  // Footer pinned to bottom of A4 page
  const footY = PH - PAD - 28
  doc.moveTo(PAD, footY).lineTo(CR, footY).strokeColor(C_BORDER).lineWidth(0.6).stroke()
  doc.font('Helvetica').fontSize(7.5).fillColor(C_MUTED)
  doc.text(
    `Thank you for shopping with ${store.storeName}.  •  Support: ${store.storeEmail}  •  ${store.storePhone}`,
    PAD,
    footY + 8,
    { width: CW, align: 'center', lineBreak: false }
  )
}

// ───────────────────────────────────────────────────────────────────────────
// 2. 4x6 INCH THERMAL SHIPPING LABELS (288 x 432 pt)
// ───────────────────────────────────────────────────────────────────────────

function renderSingleShippingLabel(
  doc: PDFKit.PDFDocument,
  order: BulkPrintOrder,
  store: ReturnType<typeof getStoreContext>,
  index: number
) {
  const LW = 288 // 4 inches
  const LH = 432 // 6 inches
  if (index > 0) doc.addPage({ size: [LW, LH], margin: 0 })

  const M = 14
  const CW = LW - M * 2

  doc.rect(0, 0, LW, LH).fill('#ffffff')
  // Outer shipping label frame
  doc.rect(M - 4, M - 4, CW + 8, LH - (M - 4) * 2).strokeColor('#111827').lineWidth(1.5).stroke()

  let y = M + 4

  // Header band: Store name + Order #
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827')
  doc.text(store.storeName.toUpperCase(), M + 4, y, { width: 150, lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827')
  doc.text(fmtOrderNo(order), M + 150, y, { width: CW - 154, align: 'right', lineBreak: false })

  y += 16
  doc.font('Helvetica').fontSize(7.5).fillColor('#4b5563')
  doc.text(`Date: ${fmtDate(order.created_at)}`, M + 4, y, { width: 130, lineBreak: false })
  const totalQty = (order.order_items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  doc.text(`Items: ${totalQty}`, M + 140, y, { width: CW - 144, align: 'right', lineBreak: false })

  y += 13
  doc.moveTo(M - 4, y).lineTo(LW - M + 4, y).strokeColor('#111827').lineWidth(1.2).stroke()
  y += 10

  // Payment Banner (PREPAID vs COD)
  const cod = isCodOrder(order)
  const codBalance = Number(order.cod_balance_amount) || Number(order.total_amount) || 0
  if (cod) {
    doc.rect(M, y, CW, 34).fill('#111827')
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#ffffff')
    doc.text('CASH ON DELIVERY (COD)', M, y + 5, { width: CW, align: 'center', lineBreak: false })
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#ffffff')
    doc.text(`COLLECT ${fmtMoney(codBalance)}`, M, y + 18, { width: CW, align: 'center', lineBreak: false })
  } else {
    doc.rect(M, y, CW, 28).fill('#f3f4f6').strokeColor('#111827').lineWidth(1).stroke()
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827')
    doc.text('PREPAID ORDER', M, y + 9, { width: CW, align: 'center', lineBreak: false })
  }

  y += cod ? 44 : 38

  // SHIP TO block (prominent)
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#6b7280')
  doc.text('DELIVER TO:', M + 4, y, { characterSpacing: 0.8, lineBreak: false })
  y += 12

  const customerName = getCustomerName(order)
  const customerPhone = getCustomerPhone(order)
  const addrLines = formatAddressLines(order.shipping_address)

  doc.font('Helvetica-Bold').fontSize(13).fillColor('#111827')
  doc.text(customerName, M + 4, y, { width: CW - 8 })
  y = doc.y + 4

  doc.font('Helvetica').fontSize(10).fillColor('#111827')
  if (addrLines.length > 0) {
    for (const line of addrLines) {
      doc.text(line, M + 4, y, { width: CW - 8 })
      y = doc.y + 2
    }
  } else {
    doc.font('Helvetica-Oblique').fontSize(9).fillColor('#6b7280')
    doc.text('No shipping address provided', M + 4, y, { width: CW - 8 })
    y = doc.y + 2
  }

  if (customerPhone) {
    y += 4
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#111827')
    doc.text(`Ph: ${customerPhone}`, M + 4, y, { width: CW - 8, lineBreak: false })
    y += 16
  } else {
    y += 8
  }

  doc.moveTo(M - 4, y).lineTo(LW - M + 4, y).strokeColor('#111827').lineWidth(0.8).stroke()
  y += 8

  // Courier / Tracking block
  if (order.courier || order.tracking_id) {
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#6b7280')
    doc.text('SHIPMENT DETAILS', M + 4, y, { characterSpacing: 0.6, lineBreak: false })
    y += 11
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111827')
    if (order.courier) {
      doc.text(`Courier: ${order.courier}`, M + 4, y, { width: CW - 8, lineBreak: false })
      y += 12
    }
    if (order.tracking_id) {
      doc.text(`AWB / Tracking: ${order.tracking_id}`, M + 4, y, { width: CW - 8, lineBreak: false })
      y += 12
    }
    doc.moveTo(M - 4, y).lineTo(LW - M + 4, y).strokeColor('#d1d5db').lineWidth(0.6).stroke()
    y += 8
  }

  // Package contents summary (truncated safely to fit label)
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#6b7280')
  doc.text('CONTENTS SUMMARY', M + 4, y, { characterSpacing: 0.6, lineBreak: false })
  y += 10

  const maxItemsY = LH - 118
  const items = order.order_items || []
  for (let i = 0; i < items.length; i++) {
    if (y > maxItemsY) {
      doc.font('Helvetica-Oblique').fontSize(7.5).fillColor('#4b5563')
      doc.text(`+ ${items.length - i} more item(s)`, M + 4, y, { width: CW - 8, lineBreak: false })
      break
    }
    const item = items[i]
    const variant = getItemVariant(item)
    const sku = getItemSku(item)
    const titleLine = `${item.quantity}x ${getItemTitle(item)}`
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#111827')
    doc.text(titleLine, M + 4, y, { width: CW - 8, lineBreak: false, ellipsis: true })
    y += 10

    const subLine = [variant ? `Variant: ${variant}` : '', sku ? `SKU: ${sku}` : '']
      .filter(Boolean)
      .join('  •  ')
    if (subLine && y <= maxItemsY) {
      doc.font('Helvetica').fontSize(7.2).fillColor('#374151')
      doc.text(subLine, M + 12, y, { width: CW - 16, lineBreak: false, ellipsis: true })
      y += 9
    }
    y += 2
  }

  // Bottom FROM / Return Address block pinned at bottom
  const fromY = LH - 104
  doc.moveTo(M - 4, fromY).lineTo(LW - M + 4, fromY).strokeColor('#111827').lineWidth(1.1).stroke()
  doc.font('Helvetica-Bold').fontSize(7).fillColor('#6b7280')
  doc.text('FROM / IF UNDELIVERED, RETURN TO:', M + 4, fromY + 5, { width: CW - 8, lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#111827')
  doc.text(store.fromName, M + 4, fromY + 15, { width: 130, lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#111827')
  doc.text(`Customer ID: ${store.customerId}`, M + 120, fromY + 16, { width: CW - 124, align: 'right', lineBreak: false })

  doc.font('Helvetica').fontSize(7.5).fillColor('#111827')
  doc.text(store.fromLine1, M + 4, fromY + 27, { width: CW - 8, lineBreak: false })
  doc.text(store.fromLine2, M + 4, fromY + 37, { width: CW - 8, lineBreak: false })
  doc.text(store.fromCityLine, M + 4, fromY + 47, { width: CW - 8, lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#111827')
  doc.text(`Ph: ${store.fromPhone}`, M + 4, fromY + 58, { width: CW - 8, lineBreak: false })
  doc.font('Helvetica').fontSize(6.8).fillColor('#6b7280')
  doc.text(`Support: ${store.storeEmail}`, M + 4, LH - M - 10, { width: CW - 8, lineBreak: false })
}

// ───────────────────────────────────────────────────────────────────────────
// 3. A4 PACKING SLIPS
// ───────────────────────────────────────────────────────────────────────────

function renderSinglePackingSlip(
  doc: PDFKit.PDFDocument,
  order: BulkPrintOrder,
  store: ReturnType<typeof getStoreContext>,
  index: number
) {
  if (index > 0) doc.addPage({ size: 'A4', margin: 0 })

  const PW = doc.page.width
  const PH = doc.page.height
  const PAD = 38
  const CW = PW - PAD * 2
  const CR = PW - PAD

  doc.rect(0, 0, PW, PH).fill('#ffffff')
  let y = PAD

  // Header
  doc.font('Helvetica-Bold').fontSize(18).fillColor('#111827')
  doc.text('PACKING SLIP', PAD, y, { lineBreak: false })
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#111827')
  doc.text(`Order ${fmtOrderNo(order)}`, CR - 180, y + 2, { width: 180, align: 'right', lineBreak: false })

  y += 22
  doc.font('Helvetica').fontSize(9).fillColor('#6b7280')
  doc.text(`${store.fromName}  •  Customer ID: ${store.customerId}`, PAD, y, { lineBreak: false })
  doc.text(`Date: ${fmtDate(order.created_at)}`, CR - 180, y, { width: 180, align: 'right', lineBreak: false })

  y += 18
  doc.moveTo(PAD, y).lineTo(CR, y).strokeColor('#111827').lineWidth(1.2).stroke()
  y += 16

  // Customer & Ship To
  const customerName = getCustomerName(order)
  const customerPhone = getCustomerPhone(order)
  const addrLines = formatAddressLines(order.shipping_address)
  const items = order.order_items || []
  const totalUnits = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)

  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#6b7280')
  doc.text('SHIP TO', PAD, y, { characterSpacing: 0.8, lineBreak: false })
  doc.text('ORDER INFO', PAD + CW * 0.58, y, { characterSpacing: 0.8, lineBreak: false })
  y += 12

  const shipStartY = y
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827')
  doc.text(customerName, PAD, y, { width: CW * 0.54 })
  y = doc.y + 3
  doc.font('Helvetica').fontSize(9.5).fillColor('#374151')
  for (const line of addrLines) {
    doc.text(line, PAD, y, { width: CW * 0.54 })
    y = doc.y + 2
  }
  if (customerPhone) {
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111827')
    doc.text(`Ph: ${customerPhone}`, PAD, y + 2, { width: CW * 0.54 })
    y = doc.y
  }

  let infoY = shipStartY
  doc.font('Helvetica').fontSize(9.5).fillColor('#111827')
  doc.text(`Total Units: ${totalUnits}`, PAD + CW * 0.58, infoY, { lineBreak: false })
  infoY += 15
  doc.text(`Payment: ${isCodOrder(order) ? 'COD' : 'Prepaid'}`, PAD + CW * 0.58, infoY, { lineBreak: false })
  infoY += 15
  if (order.courier) {
    doc.text(`Courier: ${order.courier}`, PAD + CW * 0.58, infoY, { lineBreak: false })
    infoY += 15
  }
  if (order.tracking_id) {
    doc.text(`Tracking: ${order.tracking_id}`, PAD + CW * 0.58, infoY, { lineBreak: false })
    infoY += 15
  }

  y = Math.max(y, infoY) + 22

  // Checklist table header
  const drawHeader = () => {
    doc.rect(PAD, y, CW, 24).fill('#f3f4f6')
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#374151')
    doc.text('CHECK', PAD + 8, y + 8, { width: 40, lineBreak: false })
    doc.text('ITEM / VARIANT', PAD + 52, y + 8, { width: CW - 180, lineBreak: false })
    doc.text('SKU', CR - 125, y + 8, { width: 70, lineBreak: false })
    doc.text('QTY', CR - 52, y + 8, { width: 44, align: 'center', lineBreak: false })
    y += 24
  }

  drawHeader()

  for (const item of items) {
    const title = getItemTitle(item)
    const variant = getItemVariant(item)
    const sku = getItemSku(item) || '—'
    const rowW = CW - 180
    doc.font('Helvetica-Bold').fontSize(10)
    const titleH = doc.heightOfString(title, { width: rowW })
    const rowH = Math.max(32, titleH + (variant ? 14 : 0) + 14)

    if (y + rowH > PH - PAD - 110) {
      doc.addPage({ size: 'A4', margin: 0 })
      doc.rect(0, 0, PW, PH).fill('#ffffff')
      y = PAD
      doc.font('Helvetica').fontSize(8).fillColor('#6b7280')
      doc.text(`Packing Slip ${fmtOrderNo(order)} (continued)`, PAD, y, { lineBreak: false })
      y += 16
      drawHeader()
    }

    // Checkbox square
    doc.rect(PAD + 14, y + 10, 12, 12).strokeColor('#111827').lineWidth(1).stroke()

    // Title & variant
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827')
    doc.text(title, PAD + 52, y + 8, { width: rowW })
    if (variant) {
      doc.font('Helvetica').fontSize(8.5).fillColor('#6b7280')
      doc.text(variant, PAD + 52, y + 8 + titleH + 2, { width: rowW })
    }

    doc.font('Helvetica').fontSize(9).fillColor('#374151')
    doc.text(sku, CR - 125, y + 10, { width: 70, lineBreak: false, ellipsis: true })

    // Big bold QTY badge
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827')
    doc.text(String(item.quantity), CR - 52, y + 8, { width: 44, align: 'center', lineBreak: false })

    y += rowH
    doc.moveTo(PAD, y).lineTo(CR, y).strokeColor('#e5e7eb').lineWidth(0.6).stroke()
  }

  if (order.notes?.trim()) {
    y += 18
    doc.roundedRect(PAD, y, CW, 44, 6).fillAndStroke('#fefce8', '#fde047')
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#854d0e')
    doc.text('CUSTOMER / ORDER NOTES', PAD + 12, y + 8, { lineBreak: false })
    doc.font('Helvetica').fontSize(9).fillColor('#713f12')
    doc.text(order.notes.trim(), PAD + 12, y + 20, { width: CW - 24 })
  }

  // Packed-by footer
  const footY = PH - PAD - 56
  doc.moveTo(PAD, footY).lineTo(CR, footY).strokeColor('#d1d5db').lineWidth(0.8).stroke()
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#374151')
  doc.text('Packed By: __________________________', PAD, footY + 14, { lineBreak: false })
  doc.text('Date: _______________', PAD + 260, footY + 14, { lineBreak: false })
  doc.text('QC Verified: [  ]', CR - 90, footY + 14, { width: 90, align: 'right', lineBreak: false })
  doc.font('Helvetica').fontSize(7.5).fillColor('#6b7280')
  doc.text(
    `FROM: ${store.fromLine1}, ${store.fromLine2}, ${store.fromCityLine}  •  Ph: ${store.fromPhone}  •  Customer ID: ${store.customerId}`,
    PAD,
    footY + 34,
    { width: CW, align: 'center', lineBreak: false }
  )
}

// ───────────────────────────────────────────────────────────────────────────
// PUBLIC ENTRYPOINT
// ───────────────────────────────────────────────────────────────────────────

export async function renderBulkOrdersPdf({
  orders,
  settings,
  type,
}: {
  orders: BulkPrintOrder[]
  settings: BulkPrintSettings
  type: BulkPrintType
}): Promise<Buffer> {
  const store = getStoreContext(settings)
  const initialSize: PDFKit.PDFDocumentOptions['size'] =
    type === 'labels' ? [288, 432] : 'A4'

  const doc = new PDFDocument({
    size: initialSize,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    info: {
      Title: `${store.storeName} - Bulk ${type} (${orders.length} orders)`,
      Author: store.storeName,
    },
  })

  const chunks: Buffer[] = []
  doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)))

  orders.forEach((order, index) => {
    if (type === 'invoices') {
      renderSingleInvoicePage(doc, order, store, index)
    } else if (type === 'labels') {
      renderSingleShippingLabel(doc, order, store, index)
    } else {
      renderSinglePackingSlip(doc, order, store, index)
    }
  })

  doc.end()

  return await new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
}
