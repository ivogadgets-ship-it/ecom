'use client'

import { useState } from 'react'
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  PackageCheck,
  Printer,
  Tag,
  Wrench,
  X,
} from 'lucide-react'
import { getFulfillmentDisplayLabel, getPaymentDisplayLabel } from '@/lib/orders/workflow'

export type BulkPrintDocType = 'invoices' | 'labels' | 'packing-slips'

type BulkActionNotice = {
  tone: 'success' | 'error' | 'info'
  text: string
}

const BATCH_FULFILLMENT_OPTIONS = [
  'processing',
  'shipped',
  'delivered',
  'completed',
  'cancelled',
  'returned',
] as const

const BATCH_PAYMENT_OPTIONS = ['paid', 'unpaid', 'failed', 'refunded'] as const

const PRINT_OPTIONS: Array<{
  type: BulkPrintDocType
  label: string
  subtitle: string
  icon: typeof FileText
}> = [
  {
    type: 'invoices',
    label: 'Invoices',
    subtitle: 'A4 tax invoices',
    icon: FileText,
  },
  {
    type: 'labels',
    label: 'Shipping Labels',
    subtitle: '4×6 thermal ready',
    icon: Tag,
  },
  {
    type: 'packing-slips',
    label: 'Packing Slips',
    subtitle: 'Warehouse checklist',
    icon: PackageCheck,
  },
]

export function BulkActionsBar({
  selectedIds,
  isBatchWorking,
  notice,
  onClearNotice,
  onApplyFulfillment,
  onApplyPayment,
  onRepairHealth,
  onClearSelection,
}: {
  selectedIds: string[]
  isBatchWorking: boolean
  notice: BulkActionNotice | null
  onClearNotice: () => void
  onApplyFulfillment: (status: string) => void
  onApplyPayment: (status: string) => void
  onRepairHealth: () => void
  onClearSelection: () => void
}) {
  const [batchFulfillmentStatus, setBatchFulfillmentStatus] = useState('')
  const [batchPaymentStatus, setBatchPaymentStatus] = useState('')
  const [activePrintKey, setActivePrintKey] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  if (selectedIds.length === 0) return null

  const idsParam = encodeURIComponent(selectedIds.join(','))
  const exportSelectedUrl = `/api/admin/exports/orders?ids=${idsParam}`

  const handleBulkPdf = async (type: BulkPrintDocType, mode: 'print' | 'download') => {
    const key = `${type}:${mode}`
    setActivePrintKey(key)
    setLocalError(null)

    const disposition = mode === 'download' ? 'attachment' : 'inline'
    const url = `/api/admin/orders/bulk-print?type=${type}&ids=${idsParam}&disposition=${disposition}`

    try {
      const response = await fetch(url, { method: 'GET' })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null
        throw new Error(data?.error || 'Could not generate PDF for the selected orders.')
      }

      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)

      if (mode === 'download') {
        const link = document.createElement('a')
        link.href = objectUrl
        const dateStamp = new Date().toISOString().slice(0, 10)
        link.download = `gadget-ivo-${type}-${selectedIds.length}-orders-${dateStamp}.pdf`
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
      } else {
        const printWindow = window.open(objectUrl, '_blank', 'noopener,noreferrer')
        if (!printWindow) {
          // Fallback to download if browser blocks popups
          const link = document.createElement('a')
          link.href = objectUrl
          link.download = `gadget-ivo-${type}-${selectedIds.length}-orders.pdf`
          document.body.appendChild(link)
          link.click()
          link.remove()
          setLocalError('Popup blocked — PDF was downloaded instead. Allow popups for direct print preview.')
        }
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Bulk print failed.')
    } finally {
      setActivePrintKey(null)
    }
  }

  const displayedNotice = localError
    ? { tone: 'error' as const, text: localError }
    : notice

  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 rounded-2xl lg:bottom-4 border border-gray-800 bg-gray-900 p-4 text-white shadow-2xl sm:p-5">
      <div className="flex flex-col gap-4">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gray-400">
                Bulk Actions &amp; Printing
              </p>
              <p className="text-base font-bold sm:text-lg">
                {selectedIds.length} order{selectedIds.length === 1 ? '' : 's'} selected
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRepairHealth}
              disabled={isBatchWorking}
              className="inline-flex items-center rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              {isBatchWorking ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Wrench className="mr-2 h-4 w-4" />
              )}
              Repair Health
            </button>
            <a
              href={exportSelectedUrl}
              className="inline-flex items-center rounded-xl border border-gray-700 bg-gray-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-gray-700 sm:text-sm"
            >
              <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-400" />
              Export CSV
            </a>
            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex items-center rounded-xl border border-gray-700 px-3.5 py-2 text-xs font-medium text-gray-300 transition hover:bg-gray-800 hover:text-white sm:text-sm"
            >
              <X className="mr-1.5 h-4 w-4" />
              Clear
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {displayedNotice && (
          <div
            className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
              displayedNotice.tone === 'error'
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                : displayedNotice.tone === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-sky-500/40 bg-sky-500/15 text-sky-200'
            }`}
          >
            <span>{displayedNotice.text}</span>
            <button
              type="button"
              onClick={() => {
                setLocalError(null)
                onClearNotice()
              }}
              className="text-current opacity-70 hover:opacity-100"
              aria-label="Dismiss message"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Print Cards */}
        <div className="grid gap-2.5 md:grid-cols-3">
          {PRINT_OPTIONS.map(({ type, label, subtitle, icon: Icon }) => {
            const isPrinting = activePrintKey === `${type}:print`
            const isDownloading = activePrintKey === `${type}:download`
            const isBusy = activePrintKey !== null

            return (
              <div
                key={type}
                className="flex items-center justify-between gap-2 rounded-xl border border-gray-700/80 bg-gray-950/70 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-gray-200">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{label}</p>
                    <p className="truncate text-[11px] text-gray-400">{subtitle}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleBulkPdf(type, 'print')}
                    title={`Print ${label}`}
                    className="inline-flex items-center rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isPrinting ? (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Printer className="mr-1 h-3.5 w-3.5" />
                    )}
                    Print
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleBulkPdf(type, 'download')}
                    title={`Download ${label} PDF`}
                    aria-label={`Download ${label} PDF`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gray-700 bg-gray-800 text-gray-200 transition hover:bg-gray-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Status Update Controls */}
        <div className="grid gap-2.5 border-t border-gray-800 pt-3 lg:grid-cols-2">
          <div className="flex gap-2">
            <select
              value={batchFulfillmentStatus}
              onChange={(event) => setBatchFulfillmentStatus(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-gray-700 bg-gray-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-gray-500"
            >
              <option value="">Update fulfillment status...</option>
              {BATCH_FULFILLMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {getFulfillmentDisplayLabel(option)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!batchFulfillmentStatus) return
                onApplyFulfillment(batchFulfillmentStatus)
                setBatchFulfillmentStatus('')
              }}
              disabled={!batchFulfillmentStatus || isBatchWorking}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBatchWorking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Apply
            </button>
          </div>

          <div className="flex gap-2">
            <select
              value={batchPaymentStatus}
              onChange={(event) => setBatchPaymentStatus(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-gray-700 bg-gray-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-gray-500"
            >
              <option value="">Update payment status...</option>
              {BATCH_PAYMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {getPaymentDisplayLabel(option)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (!batchPaymentStatus) return
                onApplyPayment(batchPaymentStatus)
                setBatchPaymentStatus('')
              }}
              disabled={!batchPaymentStatus || isBatchWorking}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBatchWorking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
