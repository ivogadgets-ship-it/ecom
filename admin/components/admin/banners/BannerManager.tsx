'use client'

import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BellRing, ChevronLeft, ChevronRight, ImagePlus, LayoutGrid, Plus, Save, Trash2 } from 'lucide-react'
import Input from '@/components/ui/Input'
import ImageUpload from '@/components/admin/ImageUpload'
import {
    type BannerSettings,
    type CategoryShowcaseCard,
    type CategoryShowcaseMode,
    type HomepageSlide,
    updateBannerSettings,
} from '@/lib/actions/banner-actions'

type BannerManagerProps = {
    initialSettings: BannerSettings
}

type TextareaProps = {
    label: string
    name: string
    value: string
    onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void
    rows?: number
    helperText?: string
}

function Textarea({ label, name, value, onChange, rows = 4, helperText }: TextareaProps) {
    const id = useId()
    const helperId = helperText ? `${id}-help` : undefined

    return (
        <div className="w-full">
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700">
                {label}
            </label>
            <textarea
                id={id}
                name={name}
                rows={rows}
                aria-describedby={helperId}
                className="block w-full rounded-lg border-[1.5px] border-gray-300 px-4 py-3 text-sm shadow-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/25"
                value={value}
                onChange={onChange}
            />
            {helperText ? (
                <p id={helperId} className="mt-1.5 text-xs text-gray-500">
                    {helperText}
                </p>
            ) : null}
        </div>
    )
}

function createEmptySlide(nextIndex: number): HomepageSlide {
    return {
        id: `hero-${Date.now()}-${nextIndex}`,
        badgeText: 'New Collection',
        title: 'Fresh Drop',
        highlightText: 'Live Now.',
        description: 'Add slide copy, mobile image, and CTAs for your next campaign.',
        ctaLabel: 'Shop Now',
        ctaHref: '/category',
        secondaryCtaLabel: 'Collections',
        secondaryCtaHref: '/category',
        imageUrl: '/images/placeholders/hero-editorial.jpg',
        mobileImageUrl: '/images/placeholders/hero-editorial.jpg',
    }
}

const SHOWCASE_MODE_OPTIONS: ReadonlyArray<{
    value: CategoryShowcaseMode
    label: string
    description: string
}> = [
    {
        value: 'categories_with_promo',
        label: 'Top 3 Live Categories + 4th Promo Card',
        description: 'Shows your first 3 top-level categories by sort order plus a custom 4th spotlight card.',
    },
    {
        value: 'categories_only',
        label: 'Top 4 Live Categories Only',
        description: 'Automatically pulls the first 4 top-level categories from Categories.',
    },
    {
        value: 'custom_cards',
        label: '4 Custom Showcase Cards',
        description: 'Manually configure all 4 card titles, links, descriptions, and images here.',
    },
]

type ShowcaseCardEditorProps = {
    title: string
    namePrefix: string
    card: CategoryShowcaseCard
    onChange: (patch: Partial<CategoryShowcaseCard>) => void
    helperText?: string
}

function ShowcaseCardEditor({ title, namePrefix, card, onChange, helperText }: ShowcaseCardEditorProps) {
    return (
        <div className="space-y-4 rounded-xl border border-gray-200 bg-gray-50/60 p-4">
            <div>
                <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
                {helperText ? <p className="mt-0.5 text-xs text-gray-500">{helperText}</p> : null}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                <Input
                    label="Card Title"
                    name={`${namePrefix}-name`}
                    value={card.name}
                    onChange={(event) => onChange({ name: event.target.value })}
                    placeholder="Under ₹1,799"
                />
                <Input
                    label="Link URL"
                    name={`${namePrefix}-href`}
                    value={card.href}
                    onChange={(event) => onChange({ href: event.target.value })}
                    placeholder="/products?maxPrice=1799"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                />
            </div>
            <Textarea
                label="Collections Page Description"
                name={`${namePrefix}-description`}
                value={card.description}
                onChange={(event) => onChange({ description: event.target.value })}
                rows={2}
                helperText="Shown on the /category collections page below the card title."
            />
            <div className="space-y-3">
                <span className="block text-sm font-medium text-gray-700">Card Image</span>
                <ImageUpload
                    value={card.image ? [card.image] : []}
                    onChange={(url) => onChange({ image: url })}
                    onRemove={() => onChange({ image: '' })}
                />
                <Input
                    label="Image URL"
                    name={`${namePrefix}-image`}
                    value={card.image}
                    onChange={(event) => onChange({ image: event.target.value })}
                    placeholder="https://res.cloudinary.com/..."
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                />
            </div>
        </div>
    )
}

export default function BannerManager({ initialSettings }: BannerManagerProps) {
    const modeGroupId = useId()
    const [settings, setSettings] = useState(initialSettings)
    const [selectedSlideIndex, setSelectedSlideIndex] = useState(0)
    const [selectedCustomCardIndex, setSelectedCustomCardIndex] = useState(0)
    const [saving, setSaving] = useState(false)
    const [feedback, setFeedback] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null)

    const selectedSlide = settings.slides[selectedSlideIndex] || settings.slides[0]
    const activeShowcase = settings.category_showcase
    const selectedCustomCard = activeShowcase.customCards[selectedCustomCardIndex] || activeShowcase.customCards[0]

    const updatePromoCard = (patch: Partial<CategoryShowcaseCard>) => {
        setSettings((current) => ({
            ...current,
            category_showcase: {
                ...current.category_showcase,
                promoCard: { ...current.category_showcase.promoCard, ...patch },
            },
        }))
    }

    const updateCustomCard = (index: number, patch: Partial<CategoryShowcaseCard>) => {
        setSettings((current) => ({
            ...current,
            category_showcase: {
                ...current.category_showcase,
                customCards: current.category_showcase.customCards.map((card, cardIndex) =>
                    cardIndex === index ? { ...card, ...patch } : card
                ),
            },
        }))
    }

    const activeAnnouncementPreview = useMemo(() => ({
        text: settings.announcement_text || 'Use the announcement bar to highlight shipping, offers, or launch messages.',
        label: settings.announcement_link_label || 'Learn More',
    }), [settings.announcement_link_label, settings.announcement_text])

    const updateSlide = (index: number, patch: Partial<HomepageSlide>) => {
        setSettings((current) => ({
            ...current,
            slides: current.slides.map((slide, slideIndex) =>
                slideIndex === index ? { ...slide, ...patch } : slide
            ),
        }))
    }

    const handleSave = async () => {
        setSaving(true)
        setFeedback(null)

        const formData = new FormData()
        formData.append('homepage_slides', JSON.stringify(settings.slides))
        formData.append('announcement_bar_enabled', String(settings.announcement_bar_enabled))
        formData.append('announcement_text', settings.announcement_text)
        formData.append('announcement_link_label', settings.announcement_link_label)
        formData.append('announcement_link_href', settings.announcement_link_href)
        formData.append('announcement_background', settings.announcement_background)
        formData.append('announcement_text_color', settings.announcement_text_color)
        formData.append('promise_kicker_text', settings.promise_kicker_text)
        formData.append('promise_title', settings.promise_title)
        formData.append('promise_description', settings.promise_description)
        formData.append('promise_image_url', settings.promise_image_url)
        formData.append('promise_cta_label', settings.promise_cta_label)
        formData.append('promise_cta_href', settings.promise_cta_href)
        formData.append('promise_secondary_cta_label', settings.promise_secondary_cta_label)
        formData.append('promise_secondary_cta_href', settings.promise_secondary_cta_href)
        formData.append('category_showcase', JSON.stringify(settings.category_showcase))

        const result = await updateBannerSettings(formData)
        setSaving(false)

        if (!result.success) {
            setFeedback({ tone: 'error', text: result.error || 'Could not save banner settings.' })
            return
        }

        if (result.warning) {
            setFeedback({ tone: 'warning', text: result.warning })
            return
        }

        setFeedback({ tone: 'success', text: 'Banner settings updated.' })
    }

    return (
        <form
            className="space-y-6"
            onSubmit={(event) => {
                event.preventDefault()
                void handleSave()
            }}
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="rounded-xl bg-gray-900 p-3 text-white">
                        <ImagePlus className="h-6 w-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Banner Management</h1>
                        <p className="text-sm text-gray-500">
                            Manage the announcement bar, homepage carousel slides, CTAs, category showcase, and brand promise section.
                        </p>
                    </div>
                </div>
                <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50"
                >
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Banner Settings'}
                </button>
            </div>

            {feedback ? (
                <div
                    role="status"
                    aria-live="polite"
                    className={`rounded-xl border px-4 py-3 text-sm ${
                        feedback.tone === 'success'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : feedback.tone === 'warning'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                >
                    {feedback.text}
                </div>
            ) : null}

            <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="border-b border-gray-200 px-5 py-4">
                    <div className="flex items-center gap-3">
                        <BellRing className="h-5 w-5 text-gray-700" />
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900">Announcement Bar</h2>
                            <p className="text-sm text-gray-500">Optional top strip for offers, delivery messages, or launches.</p>
                        </div>
                    </div>
                </div>
                <div className="grid gap-4 sm:gap-6 p-5 xl:grid-cols-[1.2fr,0.8fr]">
                    <div className="space-y-5">
                        <label className="flex items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-700">
                            <input
                                type="checkbox"
                                name="announcement_bar_enabled"
                                checked={settings.announcement_bar_enabled}
                                onChange={(event) => setSettings((current) => ({ ...current, announcement_bar_enabled: event.target.checked }))}
                            />
                            Show announcement bar on storefront
                        </label>
                        <Textarea
                            label="Announcement Text"
                            name="announcement_text"
                            value={settings.announcement_text}
                            onChange={(event) => setSettings((current) => ({ ...current, announcement_text: event.target.value }))}
                            rows={3}
                        />
                        <div className="grid gap-4 md:grid-cols-2">
                            <Input
                                label="Link Label"
                                name="announcement_link_label"
                                value={settings.announcement_link_label}
                                onChange={(event) => setSettings((current) => ({ ...current, announcement_link_label: event.target.value }))}
                                placeholder="Shop now"
                            />
                            <Input
                                label="Link Href"
                                name="announcement_link_href"
                                value={settings.announcement_link_href}
                                onChange={(event) => setSettings((current) => ({ ...current, announcement_link_href: event.target.value }))}
                                placeholder="/category/new-arrivals"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                            />
                        </div>
                        <div className="grid gap-4 md:grid-cols-2">
                            <Input
                                label="Background Color"
                                name="announcement_background"
                                value={settings.announcement_background}
                                onChange={(event) => setSettings((current) => ({ ...current, announcement_background: event.target.value }))}
                                placeholder="#561E26"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                            />
                            <Input
                                label="Text Color"
                                name="announcement_text_color"
                                value={settings.announcement_text_color}
                                onChange={(event) => setSettings((current) => ({ ...current, announcement_text_color: event.target.value }))}
                                placeholder="#F9F7F0"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                            />
                        </div>
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-gray-200">
                        <div
                            className="flex min-h-[124px] flex-col items-center justify-center gap-2 px-4 sm:px-6 py-5 text-center"
                            style={{
                                backgroundColor: settings.announcement_background || '#561E26',
                                color: settings.announcement_text_color || '#F9F7F0',
                            }}
                        >
                            <span className="text-xs uppercase tracking-[0.3em] opacity-70">Announcement Preview</span>
                            <p className="max-w-md text-sm font-medium">{activeAnnouncementPreview.text}</p>
                            {settings.announcement_link_label ? (
                                <span className="text-xs uppercase tracking-[0.25em] underline underline-offset-4">
                                    {activeAnnouncementPreview.label}
                                </span>
                            ) : null}
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1.05fr,0.95fr]">
                <div className="space-y-6">
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900">Homepage Carousel</h2>
                                <p className="text-sm text-gray-500">Up to 5 slides. The first slide stays synced with the legacy hero fields.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (settings.slides.length >= 5) return
                                    const nextSlides = [...settings.slides, createEmptySlide(settings.slides.length + 1)]
                                    setSettings((current) => ({ ...current, slides: nextSlides }))
                                    setSelectedSlideIndex(nextSlides.length - 1)
                                }}
                                disabled={settings.slides.length >= 5}
                                className="inline-flex items-center rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                <Plus className="mr-2 h-3.5 w-3.5" />
                                Add Slide
                            </button>
                        </div>
                        <div className="space-y-5 p-5">
                            <div className="space-y-3">
                                {settings.slides.map((slide, index) => (
                                    <div
                                        key={slide.id}
                                        className={`flex items-start justify-between rounded-xl border px-4 py-3 transition-colors ${selectedSlideIndex === index ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:bg-gray-50'}`}
                                    >
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedSlideIndex(index)}
                                                className="text-left"
                                            >
                                                <div className="text-xs uppercase tracking-[0.25em] text-gray-400">Slide {index + 1}</div>
                                                <div className="mt-1 text-sm font-semibold text-gray-900">{slide.title}</div>
                                                <div className="mt-1 text-xs text-gray-500">
                                                    {slide.ctaLabel || 'No primary CTA'} {'->'} {slide.ctaHref || '-'}
                                                    {slide.secondaryCtaLabel ? ` · ${slide.secondaryCtaLabel}` : ''}
                                                </div>
                                            </button>
                                        </div>
                                        {settings.slides.length > 1 ? (
                                            <button
                                                type="button"
                                                aria-label={`Remove slide ${index + 1}`}
                                                onClick={() => {
                                                    const nextSlides = settings.slides.filter((_, slideIndex) => slideIndex !== index)
                                                    setSettings((current) => ({ ...current, slides: nextSlides }))
                                                    setSelectedSlideIndex((current) => Math.max(0, Math.min(current, nextSlides.length - 1)))
                                                }}
                                                className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        ) : null}
                                    </div>
                                ))}
                            </div>

                            {selectedSlide ? (
                                <div className="space-y-5 rounded-2xl border border-gray-200 p-5">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Input
                                            label="Badge Text"
                                            name={`slide-${selectedSlideIndex}-badge`}
                                            value={selectedSlide.badgeText}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { badgeText: event.target.value })}
                                            helperText="Leave blank to hide badge."
                                        />
                                        <Input
                                            label="Title"
                                            name={`slide-${selectedSlideIndex}-title`}
                                            value={selectedSlide.title}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { title: event.target.value })}
                                        />
                                        <Input
                                            label="Highlight Text"
                                            name={`slide-${selectedSlideIndex}-highlight`}
                                            value={selectedSlide.highlightText}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { highlightText: event.target.value })}
                                            helperText="Optional second headline line. Leave blank to hide."
                                        />
                                    </div>
                                    <Textarea
                                        label="Description"
                                        name={`slide-${selectedSlideIndex}-description`}
                                        value={selectedSlide.description}
                                        onChange={(event) => updateSlide(selectedSlideIndex, { description: event.target.value })}
                                        helperText="Leave blank to hide description copy."
                                    />
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Input
                                            label="Primary CTA Label"
                                            name={`slide-${selectedSlideIndex}-cta-label`}
                                            value={selectedSlide.ctaLabel}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { ctaLabel: event.target.value })}
                                            helperText="Leave blank to hide primary CTA."
                                        />
                                        <Input
                                            label="Primary CTA Link"
                                            name={`slide-${selectedSlideIndex}-cta-href`}
                                            value={selectedSlide.ctaHref}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { ctaHref: event.target.value })}
                                            autoCorrect="off"
                                            autoCapitalize="none"
                                            spellCheck={false}
                                        />
                                        <Input
                                            label="Secondary CTA Label"
                                            name={`slide-${selectedSlideIndex}-secondary-cta-label`}
                                            value={selectedSlide.secondaryCtaLabel}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { secondaryCtaLabel: event.target.value })}
                                            helperText="Leave blank to hide secondary button."
                                        />
                                        <Input
                                            label="Secondary CTA Link"
                                            name={`slide-${selectedSlideIndex}-secondary-cta-href`}
                                            value={selectedSlide.secondaryCtaHref}
                                            onChange={(event) => updateSlide(selectedSlideIndex, { secondaryCtaHref: event.target.value })}
                                            placeholder="/category"
                                            autoCorrect="off"
                                            autoCapitalize="none"
                                            spellCheck={false}
                                        />
                                    </div>
                                    <div className="space-y-5">
                                        <div className="space-y-3">
                                            <label className="block text-sm font-medium text-gray-700">Desktop Banner Image</label>
                                            <ImageUpload
                                                value={selectedSlide.imageUrl ? [selectedSlide.imageUrl] : []}
                                                onChange={(url) => updateSlide(selectedSlideIndex, { imageUrl: url })}
                                                onRemove={() => updateSlide(selectedSlideIndex, { imageUrl: '' })}
                                            />
                                            <Input
                                                label="Desktop Image URL"
                                                name={`slide-${selectedSlideIndex}-image-url`}
                                                value={selectedSlide.imageUrl}
                                                onChange={(event) => updateSlide(selectedSlideIndex, { imageUrl: event.target.value })}
                                                placeholder="https://res.cloudinary.com/..."
                                                autoCorrect="off"
                                                autoCapitalize="none"
                                                spellCheck={false}
                                            />
                                        </div>
                                        <div className="space-y-3">
                                            <label className="block text-sm font-medium text-gray-700">Mobile Banner Image</label>
                                            <ImageUpload
                                                value={selectedSlide.mobileImageUrl ? [selectedSlide.mobileImageUrl] : []}
                                                onChange={(url) => updateSlide(selectedSlideIndex, { mobileImageUrl: url })}
                                                onRemove={() => updateSlide(selectedSlideIndex, { mobileImageUrl: '' })}
                                            />
                                            <Input
                                                label="Mobile Image URL"
                                                name={`slide-${selectedSlideIndex}-mobile-image-url`}
                                                value={selectedSlide.mobileImageUrl}
                                                onChange={(event) => updateSlide(selectedSlideIndex, { mobileImageUrl: event.target.value })}
                                                placeholder="https://res.cloudinary.com/..."
                                                helperText="Used below the `md` breakpoint. Defaults to desktop image when empty."
                                                autoCorrect="off"
                                                autoCapitalize="none"
                                                spellCheck={false}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <h2 className="text-lg font-semibold text-gray-900">Brand Promise Banner</h2>
                        </div>
                        <div className="space-y-5 p-5">
                            <div className="grid gap-4 md:grid-cols-2">
                                <Input
                                    label="Kicker"
                                    name="promise_kicker_text"
                                    value={settings.promise_kicker_text}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_kicker_text: event.target.value }))}
                                    helperText="Leave blank to hide kicker."
                                />
                                <Input
                                    label="Title"
                                    name="promise_title"
                                    value={settings.promise_title}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_title: event.target.value }))}
                                />
                            </div>
                            <Textarea
                                label="Description"
                                name="promise_description"
                                value={settings.promise_description}
                                onChange={(event) => setSettings((current) => ({ ...current, promise_description: event.target.value }))}
                                helperText="Leave blank to hide body copy."
                            />
                            <div className="grid gap-4 md:grid-cols-2">
                                <Input
                                    label="Primary CTA Label"
                                    name="promise_cta_label"
                                    value={settings.promise_cta_label}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_cta_label: event.target.value }))}
                                    helperText="Leave blank to hide primary CTA."
                                />
                                <Input
                                    label="Primary CTA Link"
                                    name="promise_cta_href"
                                    value={settings.promise_cta_href}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_cta_href: event.target.value }))}
                                    placeholder="/products?sort=new"
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                />
                                <Input
                                    label="Secondary CTA Label"
                                    name="promise_secondary_cta_label"
                                    value={settings.promise_secondary_cta_label}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_secondary_cta_label: event.target.value }))}
                                    helperText="Leave blank to hide secondary CTA."
                                />
                                <Input
                                    label="Secondary CTA Link"
                                    name="promise_secondary_cta_href"
                                    value={settings.promise_secondary_cta_href}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_secondary_cta_href: event.target.value }))}
                                    placeholder="/about"
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                />
                            </div>
                            <div className="space-y-3">
                                <label className="block text-sm font-medium text-gray-700">Promise Banner Image</label>
                                <ImageUpload
                                    value={settings.promise_image_url ? [settings.promise_image_url] : []}
                                    onChange={(url) => setSettings((current) => ({ ...current, promise_image_url: url }))}
                                    onRemove={() => setSettings((current) => ({ ...current, promise_image_url: '' }))}
                                />
                                <Input
                                    label="Promise Image URL"
                                    name="promise_image_url"
                                    value={settings.promise_image_url}
                                    onChange={(event) => setSettings((current) => ({ ...current, promise_image_url: event.target.value }))}
                                    placeholder="https://res.cloudinary.com/..."
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
                            <h2 className="text-lg font-semibold text-gray-900">Carousel Preview (Regal Split)</h2>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    aria-label="Previous slide preview"
                                    onClick={() => setSelectedSlideIndex((current) => Math.max(0, current - 1))}
                                    className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Next slide preview"
                                    onClick={() => setSelectedSlideIndex((current) => Math.min(settings.slides.length - 1, current + 1))}
                                    className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                        {selectedSlide ? (
                            <div className="p-5">
                                <div className="overflow-hidden rounded-2xl border border-[#B99A64]/45 bg-gradient-to-r from-[#F9F7F0] via-[#F2E9E1] to-[#E8D7CC] p-4 sm:p-6">
                                    <div className="grid items-center gap-4 sm:gap-6 md:grid-cols-2">
                                        <div className="space-y-3 text-left">
                                            {selectedSlide.badgeText ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="inline-block h-[1px] w-6 bg-[#B99A64]" />
                                                    <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#863D46]">
                                                        {selectedSlide.badgeText}
                                                    </span>
                                                </div>
                                            ) : null}
                                            <div className="font-serif text-2xl leading-tight text-[#271D1E]">
                                                {selectedSlide.title}
                                                {selectedSlide.highlightText ? (
                                                    <>
                                                        <br />
                                                        <span className="text-[#561E26]">{selectedSlide.highlightText}</span>
                                                    </>
                                                ) : null}
                                            </div>
                                            {selectedSlide.description ? (
                                                <p className="text-xs leading-relaxed text-[#5D4A4B]">
                                                    {selectedSlide.description}
                                                </p>
                                            ) : null}
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {selectedSlide.ctaLabel && selectedSlide.ctaHref ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#863D46] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F9F7F0]">
                                                        {selectedSlide.ctaLabel}
                                                        <ArrowRight className="h-3 w-3" />
                                                    </span>
                                                ) : null}
                                                {selectedSlide.secondaryCtaLabel && selectedSlide.secondaryCtaHref ? (
                                                    <span className="inline-flex items-center rounded-full border border-[#B99A64] bg-[#F9F7F0]/90 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#271D1E]">
                                                        {selectedSlide.secondaryCtaLabel}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>
                                        <div className="relative aspect-square overflow-hidden rounded-2xl border border-[#B99A64]/45 bg-[#E8D7CC]">
                                            {selectedSlide.imageUrl ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={selectedSlide.imageUrl}
                                                    alt="Slide preview"
                                                    className="hidden h-full w-full object-cover md:block"
                                                />
                                            ) : null}
                                            {selectedSlide.mobileImageUrl || selectedSlide.imageUrl ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={selectedSlide.mobileImageUrl || selectedSlide.imageUrl}
                                                    alt="Mobile slide preview"
                                                    className="h-full w-full object-cover md:hidden"
                                                />
                                            ) : null}
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-4 flex justify-center gap-2">
                                    {settings.slides.map((slide, index) => (
                                        <button
                                            key={slide.id}
                                            type="button"
                                            aria-label={`Select slide ${index + 1}`}
                                            onClick={() => setSelectedSlideIndex(index)}
                                            className={`h-2 rounded-full transition-all ${index === selectedSlideIndex ? 'w-7 bg-[#863D46]' : 'w-2 bg-[#B99A64]/60'}`}
                                        />
                                    ))}
                                </div>
                            </div>
                        ) : null}
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <h2 className="text-lg font-semibold text-gray-900">Promise Preview</h2>
                        </div>
                        <div className="p-5">
                            <div className="grid overflow-hidden rounded-2xl border border-[#B99A64]/45 bg-[#E8D7CC]/80 md:grid-cols-2">
                                <div className="relative aspect-square md:aspect-auto md:min-h-[240px]">
                                    {settings.promise_image_url ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={settings.promise_image_url}
                                            alt="Promise preview"
                                            className="absolute inset-0 h-full w-full object-cover"
                                        />
                                    ) : null}
                                </div>
                                <div className="flex flex-col justify-center gap-3 p-4 sm:p-6">
                                    {settings.promise_kicker_text ? (
                                        <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#863D46]">
                                            {settings.promise_kicker_text}
                                        </span>
                                    ) : null}
                                    <h3 className="font-serif text-2xl leading-tight text-[#271D1E]">{settings.promise_title}</h3>
                                    {settings.promise_description ? (
                                        <p className="text-xs leading-relaxed text-[#5D4A4B]">{settings.promise_description}</p>
                                    ) : null}
                                    <div className="flex flex-wrap gap-2 pt-1">
                                        {settings.promise_cta_label && settings.promise_cta_href ? (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#863D46] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F9F7F0]">
                                                {settings.promise_cta_label}
                                                <ArrowRight className="h-3 w-3" />
                                            </span>
                                        ) : null}
                                        {settings.promise_secondary_cta_label && settings.promise_secondary_cta_href ? (
                                            <span className="inline-flex items-center rounded-full border border-[#B99A64] bg-[#F9F7F0]/85 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#271D1E]">
                                                {settings.promise_secondary_cta_label}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
                    <div className="flex items-center gap-3">
                        <LayoutGrid className="h-5 w-5 text-gray-700" />
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900">Shop by Category Showcase</h2>
                            <p className="text-sm text-gray-500">
                                Controls the 4-card collection strip on the homepage and top featured cards on the collections page.
                            </p>
                        </div>
                    </div>
                    <Link
                        href="/admin/categories"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                        Manage Categories
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                </div>
                <div className="grid gap-4 sm:gap-6 p-5 xl:grid-cols-[1.05fr,0.95fr]">
                    <div className="space-y-5">
                        <Input
                            label="Homepage Section Title"
                            name="category_showcase_section_title"
                            value={activeShowcase.sectionTitle}
                            onChange={(event) =>
                                setSettings((current) => ({
                                    ...current,
                                    category_showcase: {
                                        ...current.category_showcase,
                                        sectionTitle: event.target.value,
                                    },
                                }))
                            }
                            placeholder="Shop by Category"
                            helperText="Shown above the 4-card strip on the homepage."
                        />

                        <fieldset className="space-y-2.5">
                            <legend className="text-sm font-medium text-gray-700">Showcase Card Source</legend>
                            <div className="space-y-2">
                                {SHOWCASE_MODE_OPTIONS.map((option) => {
                                    const radioId = `${modeGroupId}-${option.value}`
                                    const isSelected = activeShowcase.mode === option.value
                                    return (
                                        <div
                                            key={option.value}
                                            className={`flex items-start gap-3 rounded-lg border px-4 py-3 transition-colors ${
                                                isSelected ? 'border-gray-900 bg-gray-50' : 'border-gray-200 bg-white'
                                            }`}
                                        >
                                            <input
                                                id={radioId}
                                                type="radio"
                                                name="category_showcase_mode"
                                                value={option.value}
                                                checked={isSelected}
                                                onChange={() =>
                                                    setSettings((current) => ({
                                                        ...current,
                                                        category_showcase: {
                                                            ...current.category_showcase,
                                                            mode: option.value,
                                                        },
                                                    }))
                                                }
                                                className="mt-1 h-4 w-4 border-gray-300 text-gray-900 focus:ring-gray-900"
                                            />
                                            <label htmlFor={radioId} className="cursor-pointer">
                                                <span className="block text-sm font-medium text-gray-900">{option.label}</span>
                                                <span className="mt-0.5 block text-xs text-gray-500">{option.description}</span>
                                            </label>
                                        </div>
                                    )
                                })}
                            </div>
                        </fieldset>

                        {activeShowcase.mode === 'categories_with_promo' ? (
                            <ShowcaseCardEditor
                                title="4th Featured Promo Card"
                                namePrefix="showcase-promo"
                                card={activeShowcase.promoCard}
                                onChange={updatePromoCard}
                                helperText="Shown alongside the first 3 live top-level categories. Leave Card Title blank to show 4 live categories instead."
                            />
                        ) : null}

                        {activeShowcase.mode === 'categories_only' ? (
                            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                                <p>
                                    All 4 cards are pulled dynamically from your top-level categories ordered by <strong>Sort Order</strong> in{' '}
                                    <Link href="/admin/categories" className="font-medium text-gray-900 underline underline-offset-4">
                                        Categories
                                    </Link>
                                    .
                                </p>
                            </div>
                        ) : null}

                        {activeShowcase.mode === 'custom_cards' ? (
                            <div className="space-y-4">
                                <div className="flex flex-wrap gap-2">
                                    {activeShowcase.customCards.map((card, index) => (
                                        <button
                                            key={`custom-slot-${index}`}
                                            type="button"
                                            onClick={() => setSelectedCustomCardIndex(index)}
                                            className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                                                selectedCustomCardIndex === index
                                                    ? 'border-gray-900 bg-gray-900 text-white'
                                                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            Card {index + 1}{card.name ? `: ${card.name}` : ''}
                                        </button>
                                    ))}
                                </div>
                                {selectedCustomCard ? (
                                    <ShowcaseCardEditor
                                        title={`Custom Card ${selectedCustomCardIndex + 1}`}
                                        namePrefix={`showcase-custom-${selectedCustomCardIndex}`}
                                        card={selectedCustomCard}
                                        onChange={(patch) => updateCustomCard(selectedCustomCardIndex, patch)}
                                    />
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                                Storefront 4-Card Preview
                            </span>
                            <span className="text-xs text-gray-500">{activeShowcase.sectionTitle || 'Shop by Category'}</span>
                        </div>
                        <div className="rounded-2xl border border-[#B99A64]/45 bg-[#F9F7F0] p-4">
                            <div className="mb-3 flex items-center justify-center gap-3 text-center">
                                <span className="h-px w-6 bg-[#B99A64]/60" />
                                <span className="font-serif text-base text-[#271D1E]">
                                    {activeShowcase.sectionTitle || 'Shop by Category'}
                                </span>
                                <span className="h-px w-6 bg-[#B99A64]/60" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                {activeShowcase.mode === 'custom_cards'
                                    ? activeShowcase.customCards.map((card, index) => (
                                        <button
                                            key={`preview-custom-${index}`}
                                            type="button"
                                            onClick={() => setSelectedCustomCardIndex(index)}
                                            className={`flex flex-col overflow-hidden rounded-xl border bg-white p-2 text-left transition-all ${
                                                selectedCustomCardIndex === index
                                                    ? 'border-[#863D46] ring-2 ring-[#863D46]/25'
                                                    : 'border-[#B99A64]/40 hover:border-[#863D46]/60'
                                            }`}
                                        >
                                            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#E8D7CC]">
                                                {card.image ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={card.image} alt={card.name || `Card ${index + 1}`} className="h-full w-full object-cover" />
                                                ) : null}
                                            </div>
                                            <span className="mt-2 truncate font-serif text-xs text-[#271D1E]">
                                                {card.name || `Card ${index + 1}`}
                                            </span>
                                            <span className="truncate text-[10px] text-[#863D46]">
                                                {card.href || '/category'}
                                            </span>
                                        </button>
                                    ))
                                    : Array.from({ length: 4 }, (_, index) => {
                                        const isPromoSlot =
                                            activeShowcase.mode === 'categories_with_promo' &&
                                            index === 3 &&
                                            Boolean(activeShowcase.promoCard.name && activeShowcase.promoCard.href)

                                        if (isPromoSlot) {
                                            return (
                                                <div
                                                    key="preview-promo"
                                                    className="flex flex-col overflow-hidden rounded-xl border border-[#863D46]/45 bg-white p-2"
                                                >
                                                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#E8D7CC]">
                                                        {activeShowcase.promoCard.image ? (
                                                            // eslint-disable-next-line @next/next/no-img-element
                                                            <img
                                                                src={activeShowcase.promoCard.image}
                                                                alt={activeShowcase.promoCard.name}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : null}
                                                    </div>
                                                    <span className="mt-2 truncate font-serif text-xs text-[#271D1E]">
                                                        {activeShowcase.promoCard.name}
                                                    </span>
                                                    <span className="truncate text-[10px] text-[#863D46]">
                                                        {activeShowcase.promoCard.href}
                                                    </span>
                                                </div>
                                            )
                                        }

                                        return (
                                            <div
                                                key={`preview-live-cat-${index}`}
                                                className="flex flex-col justify-between overflow-hidden rounded-xl border border-dashed border-[#B99A64]/60 bg-white/75 p-2"
                                            >
                                                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-[#E8D7CC]/60 px-2 text-center text-[11px] font-medium text-[#5D4A4B]">
                                                    Live Category #{index + 1}
                                                </div>
                                                <span className="mt-2 truncate font-serif text-xs text-[#271D1E]">
                                                    From Categories
                                                </span>
                                                <span className="truncate text-[10px] text-gray-500">
                                                    Sorted by sort_order
                                                </span>
                                            </div>
                                        )
                                    })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex justify-end">
                <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white hover:bg-black disabled:opacity-50"
                >
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Banner Settings'}
                </button>
            </div>
        </form>
    )
}
