'use client'

import { Fragment, useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowUpDown, CalendarRange, ChevronDown, ChevronUp, Download, Filter, Plus, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { batchUpdateOrders, getOrders, repairOrders, type OrderRecord } from '@/lib/actions/order-actions'
import PaginationBar from '@/components/ui/PaginationBar'
import { BulkActionsBar } from '@/components/admin/orders/BulkActionsBar'
import { getAllowedFulfillmentStatuses, getFulfillmentDisplayLabel, getPaymentDisplayLabel } from '@/lib/orders/workflow'

const PAGE_SIZE = 12

type OrdersFilterState = {
  query: string
  fulfillmentStatus: string
  paymentStatus: string
  salesChannel: 'all' | 'pos' | 'online'
  customerType: 'all' | 'registered' | 'guest' | 'walk-in'
  paymentMethod: string
  dateFrom: string
  dateTo: string
  minAmount: string
  maxAmount: string
  sortBy: 'newest' | 'oldest' | 'amount_desc' | 'amount_asc'
}

const DEFAULT_FILTERS: OrdersFilterState = {
  query: '',
  fulfillmentStatus: '',
  paymentStatus: '',
  salesChannel: 'all',
  customerType: 'all',
  paymentMethod: '',
  dateFrom: '',
  dateTo: '',
  minAmount: '',
  maxAmount: '',
  sortBy: 'newest',
}

const PAYMENT_OPTIONS = ['paid', 'partially_paid', 'unpaid', 'pending', 'failed', 'refunded']

function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
}

function formatDateTime(value: string) {
  const date = new Date(value)
  return {
    date: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    time: date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
  }
}

type OrderItemPreview = {
  id: string
  title: string
  variantTitle: string | null
  sku: string | null
  quantity: number
  unitPrice: number
  totalPrice: number
}

function getOrderItemPreviews(order: OrderRecord): OrderItemPreview[] {
  const rawItems = Array.isArray(order.order_items) ? order.order_items : []
  return rawItems.map((raw) => {
    const item = raw as Record<string, unknown>
    const variant = (item.product_variants || null) as {
      title?: string | null
      sku?: string | null
      products?: { title?: string | null } | null
    } | null
    const quantity = Number(item.quantity ?? 0)
    const unitPrice = Number(item.unit_price ?? 0)
    const totalPrice = Number(item.total_price ?? unitPrice * quantity)
    const title =
      (typeof item.title === 'string' && item.title.trim()) ||
      variant?.products?.title ||
      'Product'
    const fromOptions = Array.isArray(item.variant_options)
      ? (item.variant_options as Array<{ name?: string | null; value?: string | null }>)
          .map((opt) => [opt?.name?.trim(), opt?.value?.trim()].filter(Boolean).join(': '))
          .filter(Boolean)
          .join(' / ')
      : ''
    const rawVariant =
      (typeof item.variant_title === 'string' && item.variant_title.trim()) ||
      fromOptions ||
      (typeof variant?.title === 'string' && variant.title.trim()) ||
      ''
    const variantTitle = rawVariant && rawVariant.toLowerCase() !== 'default variant' ? rawVariant : null
    const sku =
      (typeof item.sku === 'string' && item.sku.trim()) ||
      variant?.sku ||
      null

    return {
      id: String(item.id || `${order.id}-${title}-${sku || ''}`),
      title,
      variantTitle,
      sku,
      quantity: Number.isFinite(quantity) ? quantity : 0,
      unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
      totalPrice: Number.isFinite(totalPrice) ? totalPrice : 0,
    }
  })
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'paid':
    case 'delivered':
    case 'completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-100'
    case 'processing':
    case 'shipped':
      return 'bg-sky-50 text-sky-700 border-sky-100'
    case 'partially_paid':
      return 'bg-violet-50 text-violet-700 border-violet-100'
    case 'pending':
    case 'unpaid':
      return 'bg-amber-50 text-amber-700 border-amber-100'
    case 'failed':
    case 'cancelled':
    case 'returned':
    case 'refunded':
      return 'bg-rose-50 text-rose-700 border-rose-100'
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200'
  }
}

function buildExportUrl(filters: OrdersFilterState) {
  const params = new URLSearchParams()
  if (filters.fulfillmentStatus) params.set('status', filters.fulfillmentStatus)
  if (filters.paymentStatus) params.set('paymentStatus', filters.paymentStatus)
  if (filters.salesChannel !== 'all') params.set('salesChannel', filters.salesChannel)
  if (filters.customerType !== 'all') params.set('customerType', filters.customerType)
  if (filters.query) params.set('query', filters.query)
  if (filters.paymentMethod) params.set('paymentMethod', filters.paymentMethod)
  if (filters.dateFrom) params.set('from', filters.dateFrom)
  if (filters.dateTo) params.set('to', filters.dateTo)
  if (filters.minAmount) params.set('minAmount', filters.minAmount)
  if (filters.maxAmount) params.set('maxAmount', filters.maxAmount)
  return `/api/admin/exports/orders?${params.toString()}`
}

function countActiveFilters(filters: OrdersFilterState) {
  return [
    filters.query,
    filters.fulfillmentStatus,
    filters.paymentStatus,
    filters.salesChannel !== 'all' ? filters.salesChannel : '',
    filters.customerType !== 'all' ? filters.customerType : '',
    filters.paymentMethod,
    filters.dateFrom,
    filters.dateTo,
    filters.minAmount,
    filters.maxAmount,
    filters.sortBy !== 'newest' ? filters.sortBy : '',
  ].filter(Boolean).length
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [filters, setFilters] = useState<OrdersFilterState>(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [expandedIds, setExpandedIds] = useState<string[]>([])
  const [batchNotice, setBatchNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)

  const toggleExpanded = useCallback((orderId: string) => {
    setExpandedIds((current) =>
      current.includes(orderId)
        ? current.filter((id) => id !== orderId)
        : [...current, orderId]
    )
  }, [])
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [isBatchWorking, startBatchTransition] = useTransition()
  const [, startTransition] = useTransition()

  const loadOrders = useCallback(async (nextPage: number, nextFilters: OrdersFilterState) => {
    setLoading(true)
    setError(null)

    const result = await getOrders({
      page: nextPage,
      limit: PAGE_SIZE,
      query: nextFilters.query,
      fulfillmentStatus: nextFilters.fulfillmentStatus || undefined,
      paymentStatus: nextFilters.paymentStatus || undefined,
      salesChannel: nextFilters.salesChannel,
      customerType: nextFilters.customerType,
      paymentMethod: nextFilters.paymentMethod || undefined,
      dateFrom: nextFilters.dateFrom || undefined,
      dateTo: nextFilters.dateTo || undefined,
      minAmount: nextFilters.minAmount ? Number(nextFilters.minAmount) : undefined,
      maxAmount: nextFilters.maxAmount ? Number(nextFilters.maxAmount) : undefined,
      sortBy: nextFilters.sortBy,
    })

    setOrders(result.data || [])
    setCount(result.count || 0)
    setError(result.error || null)
    setPage(nextPage)
    setSelectedIds([])
    setLoading(false)
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadOrders(1, filters)
    }, 220)

    return () => window.clearTimeout(timeoutId)
  }, [filters, loadOrders])

  const matchedSummary = useMemo(() => {
    return {
      totalAmount: orders.reduce((sum, order) => sum + order.total_amount, 0),
      paid: orders.filter((order) => order.payment_status === 'paid').length,
      online: orders.filter((order) => order.sales_channel === 'online').length,
      attention: orders.filter((order) => ['pending', 'failed', 'unpaid', 'returned'].includes(order.status) || ['failed', 'unpaid', 'refunded'].includes(order.payment_status)).length,
      schemaIssues: orders.filter((order) => order.data_issues.length > 0).length,
    }
  }, [orders])

  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters])
  const hasAdvancedFiltersApplied = useMemo(() => (
    filters.customerType !== 'all'
    || Boolean(filters.paymentMethod || filters.dateFrom || filters.dateTo || filters.minAmount || filters.maxAmount)
  ), [filters])
  // Below lg, secondary filters stay collapsed unless toggled open or already in use.
  const showAdvanced = showAdvancedFilters || hasAdvancedFiltersApplied
  const advancedFilterClass = showAdvanced ? 'block' : 'hidden lg:block'

  const fulfillmentOptions = useMemo(() => {
    if (filters.salesChannel === 'pos') {
      return getAllowedFulfillmentStatuses('pos')
    }

    if (filters.salesChannel === 'online') {
      return getAllowedFulfillmentStatuses('online')
    }

    return Array.from(new Set([
      ...getAllowedFulfillmentStatuses('online'),
      ...getAllowedFulfillmentStatuses('pos'),
    ]))
  }, [filters.salesChannel])

  const allPageSelected = orders.length > 0 && selectedIds.length === orders.length
  const somePageSelected = selectedIds.length > 0 && !allPageSelected

  const toggleSelectAllPage = useCallback(() => {
    setSelectedIds(allPageSelected ? [] : orders.map((order) => order.id))
  }, [allPageSelected, orders])

  const handleBatchApply = (mode: 'fulfillment' | 'payment', nextStatus: string) => {
    const fulfillmentStatus = mode === 'fulfillment' ? nextStatus : undefined
    const paymentStatus = mode === 'payment' ? nextStatus : undefined
    setBatchNotice(null)

    startBatchTransition(async () => {
      const result = await batchUpdateOrders({
        ids: selectedIds,
        fulfillmentStatus,
        paymentStatus,
      })

      if (result.error && !result.updated) {
        setBatchNotice({ tone: 'error', text: result.error })
        return
      }

      if (result.failures && result.failures.length > 0) {
        setBatchNotice({
          tone: 'info',
          text: `${result.updated || 0} updated, ${result.failures.length} failed (${result.failures[0].error}).`,
        })
      } else {
        setBatchNotice({
          tone: 'success',
          text: `${result.updated || 0} order${(result.updated || 0) === 1 ? '' : 's'} updated successfully.`,
        })
      }

      await loadOrders(page, filters)
    })
  }

  const handleRepairHealth = () => {
    setBatchNotice(null)

    startBatchTransition(async () => {
      const result = await repairOrders(selectedIds)

      if (result.error && !result.updated) {
        setBatchNotice({ tone: 'error', text: result.error })
        return
      }

      const linkedNote =
        result.linkedCustomers && result.linkedCustomers > 0
          ? `, ${result.linkedCustomers} customer link${result.linkedCustomers === 1 ? '' : 's'} restored`
          : ''

      if (result.failures && result.failures.length > 0) {
        setBatchNotice({
          tone: 'info',
          text: `${result.updated || 0} repaired${linkedNote}, ${result.failures.length} failed (${result.failures[0].error}).`,
        })
      } else {
        setBatchNotice({
          tone: 'success',
          text:
            (result.updated || 0) === 0
              ? 'Selected orders are already in sync.'
              : `${result.updated} order${result.updated === 1 ? '' : 's'} repaired${linkedNote}.`,
        })
      }

      await loadOrders(page, filters)
    })
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 pb-4 sm:space-y-5 lg:pb-12">
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:gap-4 sm:rounded-[28px] sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <p className="hidden text-xs font-semibold uppercase tracking-[0.28em] text-gray-400 sm:block">Commerce Control</p>
          <div>
            <h1 className="text-xl font-black text-gray-900 sm:text-3xl"><span className="sm:hidden">Orders</span><span className="hidden sm:inline">Orders Command Center</span></h1>
            <p className="mt-2 hidden max-w-3xl text-sm text-gray-500 sm:block">
              One production queue for POS and online orders. Search, filter, and update live records without fighting the layout.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 lg:w-auto">
          <a
            href={buildExportUrl(filters)}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-sm sm:px-4 font-medium text-gray-700 shadow-sm transition hover:bg-gray-50"
          >
            <Download className="mr-1.5 h-4 w-4 sm:mr-2" />
            Export<span className="hidden sm:inline">&nbsp;CSV</span>
          </a>
          <button
            type="button"
            onClick={() => startTransition(() => loadOrders(page, filters))}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-gray-200 bg-white px-2 py-2.5 text-sm sm:px-4 font-medium text-gray-700 shadow-sm transition hover:bg-gray-50"
          >
            <RefreshCw className="mr-1.5 h-4 w-4 sm:mr-2" />
            Refresh
          </button>
          <Link
            href="/admin/orders/new"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gray-900 px-2 py-2.5 text-sm sm:px-4 font-medium text-white shadow-sm transition hover:bg-black"
          >
            <Plus className="mr-1.5 h-4 w-4 sm:mr-2" />
            <span className="sm:hidden">New</span><span className="hidden sm:inline">Create Order</span>
          </Link>
        </div>
      </div>

      <div className="-mx-3 flex snap-x gap-2 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:px-0 xl:grid-cols-5 [&::-webkit-scrollbar]:hidden">
        {[
          { label: 'Matched Orders', value: count, helper: 'Across current filters' },
          { label: 'Page Revenue', value: formatCurrency(matchedSummary.totalAmount), helper: 'Visible rows only' },
          { label: 'Paid Orders', value: matchedSummary.paid, helper: 'Current page snapshot' },
          { label: 'Need Attention', value: matchedSummary.attention, helper: 'Pending, unpaid, failed, returned' },
          { label: 'Data Issues', value: matchedSummary.schemaIssues, helper: 'Visible rows needing review' },
        ].map((card) => (
          <div key={card.label} className="min-w-[42%] shrink-0 snap-start rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm sm:min-w-0 sm:p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400 sm:text-xs sm:tracking-[0.22em]">{card.label}</p>
            <p className="mt-2 text-xl font-black text-gray-900 sm:mt-3 sm:text-3xl">{card.value}</p>
            <p className="mt-1 hidden text-sm text-gray-500 sm:block">{card.helper}</p>
          </div>
        ))}
      </div>

      {matchedSummary.schemaIssues > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm sm:px-5 sm:py-4">
          {matchedSummary.schemaIssues} orders on this page still have incomplete contact or field consistency checks. Review the flagged rows before final fulfillment or payment follow-up.
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:rounded-[28px] sm:p-5">
        <div className="mb-4 flex flex-col gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2">
            <Filter className="mt-0.5 h-4 w-4 text-gray-400" />
            <div>
              <span className="text-sm font-semibold text-gray-900">Order filters</span>
              <p className="mt-1 hidden text-sm text-gray-500 sm:block">Keep the common filters visible and tuck the rest away on smaller screens.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeFilterCount > 0 && (
              <span className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-gray-600">
                {activeFilterCount} active
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((current) => !current)}
              className="inline-flex items-center rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 lg:hidden"
            >
              {showAdvanced ? <ChevronUp className="mr-2 h-4 w-4" /> : <ChevronDown className="mr-2 h-4 w-4" />}
              Advanced filters
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters(DEFAULT_FILTERS)
                setShowAdvancedFilters(false)
              }}
              className="text-sm font-medium text-gray-500 transition hover:text-gray-900"
            >
              Reset filters
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))]">
          <label className="col-span-2 block lg:col-span-1">
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Search</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={filters.query}
                onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
                placeholder="Order number, contact, tracking, notes"
                className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white py-3 pl-10 pr-4 text-sm text-gray-900 shadow-sm transition focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Fulfillment</span>
            <select
              value={filters.fulfillmentStatus}
              onChange={(event) => setFilters((current) => ({ ...current, fulfillmentStatus: event.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            >
              <option value="">All fulfillment states</option>
              {fulfillmentOptions.map((option) => (
                <option key={option} value={option}>{getFulfillmentDisplayLabel(option)}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Payment</span>
            <select
              value={filters.paymentStatus}
              onChange={(event) => setFilters((current) => ({ ...current, paymentStatus: event.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            >
              <option value="">All payment states</option>
              {PAYMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>{getPaymentDisplayLabel(option)}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Customer Type</span>
            <select
              value={filters.customerType}
              onChange={(event) => setFilters((current) => ({ ...current, customerType: event.target.value as OrdersFilterState['customerType'] }))}
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            >
              <option value="all">All customers</option>
              <option value="registered">Registered</option>
              <option value="guest">Guest checkout</option>
            </select>
          </label>

          <label className={`${advancedFilterClass} min-w-0`}>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Payment Method</span>
            <input
              type="text"
              value={filters.paymentMethod}
              onChange={(event) => setFilters((current) => ({ ...current, paymentMethod: event.target.value }))}
              placeholder="UPI, Card, Netbanking..."
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            />
          </label>

          <label className={`${advancedFilterClass} min-w-0`}>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">From</span>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) => setFilters((current) => ({ ...current, dateFrom: event.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            />
          </label>

          <label className={`${advancedFilterClass} min-w-0`}>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">To</span>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(event) => setFilters((current) => ({ ...current, dateTo: event.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            />
          </label>

          <label className={`${advancedFilterClass} min-w-0`}>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Min Amount</span>
            <input
              type="number"
              min="0"
              value={filters.minAmount}
              onChange={(event) => setFilters((current) => ({ ...current, minAmount: event.target.value }))}
              placeholder="0"
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            />
          </label>

          <label className={`${advancedFilterClass} min-w-0`}>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">Max Amount</span>
            <input
              type="number"
              min="0"
              value={filters.maxAmount}
              onChange={(event) => setFilters((current) => ({ ...current, maxAmount: event.target.value }))}
              placeholder="50000"
              className="w-full rounded-xl border-[1.5px] border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/15"
            />
          </label>
        </div>

        <div className={`${showAdvanced ? 'flex' : 'hidden lg:flex'} mt-4 flex-col gap-3 rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            Live orders are shown with channel, payment, and fulfillment values normalized into one admin view.
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <ArrowUpDown className="h-4 w-4 text-gray-400" />
            <select
              value={filters.sortBy}
              onChange={(event) => setFilters((current) => ({ ...current, sortBy: event.target.value as OrdersFilterState['sortBy'] }))}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none sm:w-auto"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount_desc">Amount high to low</option>
              <option value="amount_asc">Amount low to high</option>
            </select>
          </label>
        </div>
      </div>

      {batchNotice && selectedIds.length === 0 && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm sm:px-5 ${
            batchNotice.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : batchNotice.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-sky-200 bg-sky-50 text-sky-800'
          }`}
        >
          <span>{batchNotice.text}</span>
          <button
            type="button"
            onClick={() => setBatchNotice(null)}
            className="text-xs font-semibold uppercase tracking-wider opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm sm:rounded-[28px]">
        <div className="border-b border-gray-100 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Orders Ledger</h2>
              <p className="text-sm text-gray-500">Manage your online storefront and guest orders.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
              {orders.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 select-none">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = somePageSelected
                      }}
                      onChange={toggleSelectAllPage}
                      aria-label="Select all orders on this page"
                      className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                    />
                    <span>
                      {allPageSelected
                        ? `All ${orders.length} selected`
                        : selectedIds.length > 0
                          ? `${selectedIds.length} of ${orders.length} selected`
                          : `Select all (${orders.length})`}
                    </span>
                  </label>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="border-l border-gray-200 pl-2 text-xs font-semibold text-gray-500 transition hover:text-gray-900"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2">
                <CalendarRange className="h-4 w-4" />
                Page {page} of {Math.max(1, Math.ceil((count || 0) / PAGE_SIZE))}
              </div>
            </div>
          </div>
        </div>

        <div className="divide-y divide-gray-100 lg:hidden">
          {loading ? (
            <div className="px-4 py-16 text-center text-sm text-gray-500">Loading orders...</div>
          ) : error ? (
            <div className="px-4 py-16 text-center text-sm text-red-600">{error}</div>
          ) : orders.length === 0 ? (
            <div className="px-4 py-16 text-center text-sm text-gray-500">No orders match these filters.</div>
          ) : (
            orders.map((order) => {
              const created = formatDateTime(order.created_at)
              const isSelected = selectedIds.includes(order.id)
              const isExpanded = expandedIds.includes(order.id)
              const itemPreviews = getOrderItemPreviews(order)

              return (
                <div key={order.id} className={`space-y-4 px-4 py-4 ${isSelected ? 'bg-gray-50' : 'bg-white'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/orders/${order.id}`} className="text-sm font-bold text-gray-900 hover:text-black">
                          #{order.order_number || order.id.slice(0, 8)}
                        </Link>
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${getStatusBadge(order.status)}`}>
                          {order.status}
                        </span>
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${getStatusBadge(order.payment_status)}`}>
                          {getPaymentDisplayLabel(order.payment_status)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-gray-900">{order.customer_label}</p>
                      <p className="text-sm text-gray-500">{order.customer_email || order.customer_phone || 'No direct contact'}</p>
                      <p className="mt-1 text-xs text-gray-400">{created.date} at {created.time}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(event) => {
                        setSelectedIds((current) => {
                          if (event.target.checked) {
                            return [...current, order.id]
                          }

                          return current.filter((value) => value !== order.id)
                        })
                      }}
                      className="mt-1 h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3 text-sm">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">Channel</p>
                      <p className="mt-1 font-semibold text-gray-900">{order.sales_channel.toUpperCase()}</p>
                      <p className="text-xs text-gray-500">{order.payment_method || 'Method unknown'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">Amount</p>
                      <p className="mt-1 font-semibold text-gray-900">{formatCurrency(order.total_amount)}</p>
                      {order.payment_status === 'partially_paid' && order.cod_balance_amount > 0 && (
                        <p className="text-xs font-semibold text-violet-700">Collect {formatCurrency(order.cod_balance_amount)}</p>
                      )}
                      <p className="text-xs text-gray-500">{order.item_count} item{order.item_count === 1 ? '' : 's'}</p>
                    </div>
                  </div>

                  {itemPreviews.length > 0 && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => toggleExpanded(order.id)}
                        className="inline-flex w-full items-center justify-between rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
                      >
                        <span>
                          {isExpanded ? 'Hide ordered items' : `View ordered items (${itemPreviews.length})`}
                        </span>
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-gray-500" /> : <ChevronDown className="h-3.5 w-3.5 text-gray-500" />}
                      </button>
                      {isExpanded && (
                        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-gray-50/70">
                          {itemPreviews.map((item) => (
                            <div key={item.id} className="flex items-start justify-between gap-3 px-3 py-2 text-xs">
                              <div className="min-w-0">
                                <p className="font-semibold text-gray-900">{item.title}</p>
                                {(item.variantTitle || item.sku) && (
                                  <p className="text-[11px] text-gray-500">
                                    {[item.variantTitle, item.sku ? `SKU: ${item.sku}` : null].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="font-semibold text-gray-900">{formatCurrency(item.totalPrice)}</p>
                                <p className="text-[11px] text-gray-500">Qty {item.quantity} × {formatCurrency(item.unitPrice)}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {order.data_issues.length === 0 ? (
                        <span className="inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                          Healthy
                        </span>
                      ) : (
                        <div className="space-y-1">
                          <span className="inline-flex rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-amber-700">
                            {order.data_issues.length} issue{order.data_issues.length > 1 ? 's' : ''}
                          </span>
                          <p className="text-xs text-gray-500">{order.data_issues[0]}</p>
                        </div>
                      )}
                    </div>
                    <Link href={`/admin/orders/${order.id}`} className="text-sm font-semibold text-gray-500 hover:text-gray-900">
                      Open
                    </Link>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = somePageSelected
                    }}
                    onChange={toggleSelectAllPage}
                    aria-label="Select all orders on this page"
                    className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                  />
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Order</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Customer</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Channel</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Payment</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Fulfillment</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Data Health</th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Items</th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Amount</th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-5 py-16 text-center text-sm text-gray-500">Loading orders...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={10} className="px-5 py-16 text-center text-sm text-red-600">{error}</td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-16 text-center text-sm text-gray-500">No orders match these filters.</td>
                </tr>
              ) : (
                orders.map((order) => {
                  const created = formatDateTime(order.created_at)
                  const isSelected = selectedIds.includes(order.id)
                  const isExpanded = expandedIds.includes(order.id)
                  const itemPreviews = getOrderItemPreviews(order)

                  return (
                    <Fragment key={order.id}>
                    <tr className={`transition ${isSelected ? 'bg-gray-50' : 'hover:bg-gray-50/80'}`}>
                      <td className="px-5 py-4 align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(event) => {
                            setSelectedIds((current) => {
                              if (event.target.checked) {
                                return [...current, order.id]
                              }

                              return current.filter((value) => value !== order.id)
                            })
                          }}
                          className="mt-1 h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                        />
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Link href={`/admin/orders/${order.id}`} className="text-sm font-bold text-gray-900 hover:text-black">
                              #{order.order_number || order.id.slice(0, 8)}
                            </Link>
                            {order.payment_request_token && (
                              <span className="rounded-full border border-sky-100 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700">
                                Payment Link
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-gray-500">{created.date}</div>
                          <div className="text-xs text-gray-400">{created.time}</div>
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-gray-900">{order.customer_label}</p>
                          <div className="text-xs text-gray-500">
                            {order.customer_email || order.customer_phone || 'No direct contact'}
                          </div>
                          <span className="inline-flex rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600">
                            {order.customer_type}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="space-y-1">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${
                            order.sales_channel === 'pos' ? 'border-amber-100 bg-amber-50 text-amber-700' : 'border-indigo-100 bg-indigo-50 text-indigo-700'
                          }`}>
                            {order.sales_channel}
                          </span>
                          <div className="text-xs text-gray-500">{order.payment_method || 'Method unknown'}</div>
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="space-y-1">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${getStatusBadge(order.payment_status)}`}>
                            {getPaymentDisplayLabel(order.payment_status)}
                          </span>
                          {order.payment_status === 'partially_paid' && order.cod_balance_amount > 0 ? (
                            <div className="text-xs font-semibold text-violet-700">Collect {formatCurrency(order.cod_balance_amount)} on delivery</div>
                          ) : (
                            <div className="text-xs text-gray-500">{order.currency || 'INR'}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${getStatusBadge(order.status)}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        {order.data_issues.length === 0 ? (
                          <span className="inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                            Healthy
                          </span>
                        ) : (
                          <div className="space-y-2">
                            <span className="inline-flex rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-amber-700">
                              {order.data_issues.length} issue{order.data_issues.length > 1 ? 's' : ''}
                            </span>
                            <div className="space-y-1">
                              {order.data_issues.slice(0, 2).map((issue) => (
                                <p key={issue} className="max-w-[220px] text-xs text-gray-500">
                                  {issue}
                                </p>
                              ))}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        {itemPreviews.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(order.id)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
                          >
                            <span>{order.item_count}</span>
                            {isExpanded ? <ChevronUp className="h-3.5 w-3.5 text-gray-500" /> : <ChevronDown className="h-3.5 w-3.5 text-gray-500" />}
                          </button>
                        ) : (
                          <span className="text-sm font-semibold text-gray-900">{order.item_count}</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        <div className="text-sm font-bold text-gray-900">{formatCurrency(order.total_amount)}</div>
                        {order.notes && <div className="mt-1 line-clamp-2 text-xs text-gray-400">{order.notes}</div>}
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        <Link href={`/admin/orders/${order.id}`} className="text-sm font-semibold text-gray-500 hover:text-gray-900">
                          Open
                        </Link>
                      </td>
                    </tr>
                    {isExpanded && itemPreviews.length > 0 && (
                      <tr className="bg-gray-50/70">
                        <td colSpan={10} className="px-5 py-3">
                          <div className="rounded-xl border border-gray-200 bg-white">
                            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-500">
                              <span>Ordered products ({itemPreviews.length})</span>
                              <span>Line total</span>
                            </div>
                            <div className="divide-y divide-gray-100">
                              {itemPreviews.map((item) => (
                                <div key={item.id} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-gray-900">{item.title}</p>
                                    {(item.variantTitle || item.sku) && (
                                      <p className="text-xs text-gray-500">
                                        {[item.variantTitle, item.sku ? `SKU: ${item.sku}` : null].filter(Boolean).join(' · ')}
                                      </p>
                                    )}
                                  </div>
                                  <div className="shrink-0 text-right">
                                    <p className="font-semibold text-gray-900">{formatCurrency(item.totalPrice)}</p>
                                    <p className="text-xs text-gray-500">Qty {item.quantity} × {formatCurrency(item.unitPrice)}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          totalItems={count}
          pageSize={PAGE_SIZE}
          onPageChange={(nextPage) => startTransition(() => loadOrders(nextPage, filters))}
        />
      </div>

      <BulkActionsBar
        selectedIds={selectedIds}
        isBatchWorking={isBatchWorking}
        notice={batchNotice}
        onClearNotice={() => setBatchNotice(null)}
        onApplyFulfillment={(status) => handleBatchApply('fulfillment', status)}
        onApplyPayment={(status) => handleBatchApply('payment', status)}
        onRepairHealth={handleRepairHealth}
        onClearSelection={() => {
          setSelectedIds([])
          setBatchNotice(null)
        }}
      />
    </div>
  )
}
