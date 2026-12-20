'use client'

import { useState, useEffect } from 'react'
import { getInventoryItems, getInventoryStats, updateStock, updateBinLocation, type InventoryItem } from '@/lib/actions/inventory-actions'
import { Search, AlertTriangle, Package, XCircle, Edit2, Check, X, MapPin, Minus, Plus } from 'lucide-react'
import PaginationBar from '@/components/ui/PaginationBar'

export default function InventoryPage() {
    const [items, setItems] = useState<InventoryItem[]>([])
    const [count, setCount] = useState(0)
    const [stats, setStats] = useState({ totalItems: 0, lowStock: 0, outOfStock: 0 })
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [page, setPage] = useState(1)
    const PAGE_SIZE = 10

    // Editing State
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editForm, setEditForm] = useState<{ quantity: number, bin: string }>({ quantity: 0, bin: '' })
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async (query?: string, nextPage: number = 1) => {
        setLoading(true)
        const [itemsRes, statsData] = await Promise.all([
            getInventoryItems(query, nextPage, PAGE_SIZE),
            getInventoryStats()
        ])
        setItems(itemsRes.items || [])
        setCount(itemsRes.count || itemsRes.items.length || 0)
        setStats(statsData)
        setPage(nextPage)
        setLoading(false)
    }

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault()
        loadData(searchQuery, 1)
    }

    const totalPages = Math.max(1, Math.ceil((count || items.length) / PAGE_SIZE))
    const currentPage = Math.min(page, totalPages)
    const visibleItems = items

    const startEdit = (item: InventoryItem) => {
        setEditingId(item.id)
        setEditForm({ quantity: item.quantity, bin: item.bin_location || '' })
    }

    const cancelEdit = () => {
        setEditingId(null)
    }

    const saveEdit = async () => {
        if (!editingId) return
        setSaving(true)

        // Parallel updates
        await Promise.all([
            updateStock(editingId, editForm.quantity),
            updateBinLocation(editingId, editForm.bin)
        ])

        await loadData(searchQuery, currentPage) // Reload to get fresh state
        setEditingId(null)
        setSaving(false)
    }

    return (
        <div className="max-w-6xl mx-auto pb-10">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight mb-4 sm:mb-6">Inventory</h1>

            {/* Stats: compact 3-up on phones */}
            <div className="grid grid-cols-3 gap-2 mb-4 md:hidden">
                {[
                    { label: 'Variants', value: stats.totalItems, tone: 'text-gray-900' },
                    { label: 'Low', value: stats.lowStock, tone: 'text-yellow-600' },
                    { label: 'Out', value: stats.outOfStock, tone: 'text-red-600' },
                ].map((stat) => (
                    <div key={stat.label} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 shadow-sm">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{stat.label}</p>
                        <p className={`text-xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</p>
                    </div>
                ))}
            </div>

            {/* Stats Cards */}
            <div className="hidden md:grid grid-cols-3 gap-4 sm:gap-6 mb-5 sm:mb-8">
                <div className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-sm flex items-center">
                    <div className="p-3 bg-gray-50 rounded-full mr-4">
                        <Package className="w-6 h-6 text-gray-900" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500">Total Variants</p>
                        <p className="text-2xl font-bold text-gray-900">{stats.totalItems}</p>
                    </div>
                </div>
                <div className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-sm flex items-center">
                    <div className="p-3 bg-yellow-50 rounded-full mr-4">
                        <AlertTriangle className="w-6 h-6 text-yellow-600" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500">Low Stock</p>
                        <p className="text-2xl font-bold text-gray-900">{stats.lowStock}</p>
                    </div>
                </div>
                <div className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-sm flex items-center">
                    <div className="p-3 bg-red-50 rounded-full mr-4">
                        <XCircle className="w-6 h-6 text-red-600" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500">Out of Stock</p>
                        <p className="text-2xl font-bold text-gray-900">{stats.outOfStock}</p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="bg-white p-3 sm:p-4 rounded-xl border border-gray-200 shadow-sm mb-4 sm:mb-6">
                <form onSubmit={handleSearch} className="flex gap-2">
                    <div className="relative flex-1 min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                            type="search"
                            enterKeyHint="search"
                            placeholder="Product name or SKU..."
                            className="block w-full pl-10 pr-3 py-2.5 text-base border border-gray-300 rounded-lg focus:ring-gray-900 focus:border-gray-900 sm:text-sm text-gray-900 placeholder:text-gray-400"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <button type="submit" className="shrink-0 px-4 py-2.5 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors">
                        Search
                    </button>
                </form>
            </div>

            {/* Phone list */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden md:hidden">
                {loading ? (
                    <p className="px-4 py-12 text-center text-sm text-gray-500">Loading inventory...</p>
                ) : items.length === 0 ? (
                    <p className="px-4 py-12 text-center text-sm text-gray-500">No products found.</p>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {visibleItems.map((item) => {
                            const isEditing = editingId === item.id
                            const statusPill =
                                item.status === 'out_of_stock' ? 'bg-red-100 text-red-800'
                                    : item.status === 'low_stock' ? 'bg-yellow-100 text-yellow-800'
                                        : 'bg-green-100 text-green-800'
                            const statusLabel =
                                item.status === 'out_of_stock' ? 'Out' : item.status === 'low_stock' ? 'Low' : 'In stock'
                            return (
                                <li key={item.id} className={`px-4 py-3 ${isEditing ? 'bg-gray-50' : ''}`}>
                                    <div className="flex items-center gap-3">
                                        {item.product_image ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={item.product_image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                                        ) : (
                                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100">
                                                <Package className="h-5 w-5 text-gray-300" />
                                            </span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-gray-900">{item.product_title}</p>
                                            <p className="truncate text-xs text-gray-500">
                                                {[item.title !== 'Default Variant' ? item.title : null, item.sku, item.bin_location ? `Bin ${item.bin_location}` : null].filter(Boolean).join(' · ') || '—'}
                                            </p>
                                        </div>
                                        {!isEditing && (
                                            <button
                                                type="button"
                                                onClick={() => startEdit(item)}
                                                className="flex shrink-0 items-center gap-2 rounded-xl border border-gray-200 py-1.5 pl-3 pr-2 active:bg-gray-100"
                                                aria-label={`Edit stock for ${item.product_title}`}
                                            >
                                                <span className="text-right">
                                                    <span className="block text-base font-bold leading-tight tabular-nums text-gray-900">{item.quantity}</span>
                                                    <span className={`inline-flex rounded-full px-1.5 text-[10px] font-semibold leading-4 ${statusPill}`}>{statusLabel}</span>
                                                </span>
                                                <Edit2 className="h-4 w-4 text-gray-400" />
                                            </button>
                                        )}
                                    </div>

                                    {isEditing && (
                                        <div className="mt-3 space-y-3">
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditForm({ ...editForm, quantity: Math.max(0, editForm.quantity - 1) })}
                                                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-300 bg-white active:bg-gray-100"
                                                    aria-label="Decrease stock"
                                                >
                                                    <Minus className="h-5 w-5" />
                                                </button>
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    value={editForm.quantity}
                                                    onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) || 0 })}
                                                    className="h-12 min-w-0 flex-1 rounded-xl border border-gray-300 text-center text-lg font-bold tabular-nums text-gray-900"
                                                    aria-label="Stock quantity"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setEditForm({ ...editForm, quantity: editForm.quantity + 1 })}
                                                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-300 bg-white active:bg-gray-100"
                                                    aria-label="Increase stock"
                                                >
                                                    <Plus className="h-5 w-5" />
                                                </button>
                                            </div>
                                            <label className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3">
                                                <MapPin className="h-4 w-4 shrink-0 text-gray-400" />
                                                <input
                                                    type="text"
                                                    value={editForm.bin}
                                                    onChange={(e) => setEditForm({ ...editForm, bin: e.target.value })}
                                                    className="h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-gray-900 focus:ring-0"
                                                    placeholder="Bin location (e.g. A-01)"
                                                />
                                            </label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button type="button" onClick={cancelEdit} disabled={saving} className="h-11 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-gray-700 disabled:opacity-50">
                                                    Cancel
                                                </button>
                                                <button type="button" onClick={saveEdit} disabled={saving} className="h-11 rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-50">
                                                    {saving ? 'Saving...' : 'Save'}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>

            {/* Table */}
            <div className="hidden md:block bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product / Variant</th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
                            <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Bin Loc</th>
                            <th className="px-4 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock Level</th>
                            <th className="px-4 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Status</th>
                            <th className="px-4 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {loading ? (
                            <tr><td colSpan={6} className="px-4 sm:px-6 py-12 text-center text-gray-500">Loading inventory...</td></tr>
                        ) : items.length === 0 ? (
                            <tr><td colSpan={6} className="px-4 sm:px-6 py-12 text-center text-gray-500">No products found.</td></tr>
                        ) : (
                            visibleItems.map(item => (
                                <tr key={item.id} className="hover:bg-gray-50 group">
                                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            {item.product_image && (
                                                <img src={item.product_image} alt="" className="h-10 w-10 rounded-md object-cover mr-3" />
                                            )}
                                            <div>
                                                <div className="text-sm font-medium text-gray-900">{item.product_title}</div>
                                                <div className="text-sm text-gray-500">{item.title !== 'Default Variant' ? item.title : ''}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {item.sku || '-'}
                                    </td>

                                    {/* Editable Fields Logic */}
                                    {editingId === item.id ? (
                                        <>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center">
                                                    <MapPin className="w-4 h-4 text-gray-400 mr-1" />
                                                    <input
                                                        type="text"
                                                        value={editForm.bin}
                                                        onChange={(e) => setEditForm({ ...editForm, bin: e.target.value })}
                                                        className="w-20 p-1 text-sm border border-gray-300 rounded focus:ring-gray-900 focus:border-gray-900 text-gray-900 placeholder:text-gray-400"
                                                        placeholder="A-01"
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                                                <input
                                                    type="number"
                                                    value={editForm.quantity}
                                                    onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) || 0 })}
                                                    className="w-24 p-1 text-sm border border-gray-300 rounded focus:ring-gray-900 focus:border-gray-900 text-right text-gray-900 placeholder:text-gray-400"
                                                />
                                            </td>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                                                <span className="text-xs text-gray-400 italic">Editing...</span>
                                            </td>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <div className="flex justify-end space-x-2">
                                                    <button onClick={saveEdit} disabled={saving} className="text-green-600 hover:text-green-900 p-1">
                                                        <Check className="w-5 h-5" />
                                                    </button>
                                                    <button onClick={cancelEdit} disabled={saving} className="text-gray-400 hover:text-gray-600 p-1">
                                                        <X className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {item.bin_location ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                                                        {item.bin_location}
                                                    </span>
                                                ) : <span className="text-gray-300">-</span>}
                                            </td>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-gray-900">
                                                {item.quantity}
                                            </td>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                                                {item.status === 'out_of_stock' && (
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                                        Out of Stock
                                                    </span>
                                                )}
                                                {item.status === 'low_stock' && (
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                                                        Low Stock
                                                    </span>
                                                )}
                                                {item.status === 'in_stock' && (
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                        In Stock
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button onClick={() => startEdit(item)} className="text-gray-900 hover:text-black opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity" aria-label="Edit stock">
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </>
                                    )}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <PaginationBar
                page={currentPage}
                totalItems={count}
                pageSize={PAGE_SIZE}
                onPageChange={(nextPage) => loadData(searchQuery, nextPage)}
            />
        </div>
    )
}
