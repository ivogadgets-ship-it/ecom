'use server'

import { revalidatePath } from 'next/cache'
import { revalidateStorefront } from '@/lib/storefront-revalidate'
import { requireActionPermission } from '@/lib/auth'
import { createClient } from '@/lib/supabase'

export type HomepageSlide = {
    id: string
    badgeText: string
    title: string
    highlightText: string
    description: string
    ctaLabel: string
    ctaHref: string
    secondaryCtaLabel: string
    secondaryCtaHref: string
    imageUrl: string
    mobileImageUrl: string
}

export type CategoryShowcaseMode = 'categories_with_promo' | 'categories_only' | 'custom_cards'

export type CategoryShowcaseCard = {
    name: string
    href: string
    description: string
    image: string
}

export type CategoryShowcaseSettings = {
    sectionTitle: string
    mode: CategoryShowcaseMode
    promoCard: CategoryShowcaseCard
    customCards: CategoryShowcaseCard[]
}

export type BannerSettings = {
    slides: HomepageSlide[]
    announcement_bar_enabled: boolean
    announcement_text: string
    announcement_link_label: string
    announcement_link_href: string
    announcement_background: string
    announcement_text_color: string
    promise_kicker_text: string
    promise_title: string
    promise_description: string
    promise_image_url: string
    promise_cta_label: string
    promise_cta_href: string
    promise_secondary_cta_label: string
    promise_secondary_cta_href: string
    category_showcase: CategoryShowcaseSettings
}

type AppSettingsBannerRow = {
    homepage_slides?: unknown
    announcement_bar_enabled?: boolean | null
    announcement_text?: string | null
    announcement_link_label?: string | null
    announcement_link_href?: string | null
    announcement_background?: string | null
    announcement_text_color?: string | null
    promise_kicker_text?: string | null
    promise_title?: string | null
    promise_description?: string | null
    promise_image_url?: string | null
    promise_cta_label?: string | null
    promise_cta_href?: string | null
    promise_secondary_cta_label?: string | null
    promise_secondary_cta_href?: string | null
    category_showcase?: unknown
    hero_badge_text?: string | null
    hero_title?: string | null
    hero_highlight_text?: string | null
    hero_description?: string | null
    hero_cta_label?: string | null
    hero_cta_href?: string | null
    hero_image_url?: string | null
}

const defaultSlides: HomepageSlide[] = [
    {
        id: 'hero-1',
        badgeText: 'COMPLETE GADGET SHOP',
        title: 'Tech You Can Trust',
        highlightText: 'Genuine. Warranty Backed.',
        description: 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.',
        ctaLabel: 'Shop Gadgets',
        ctaHref: '/products',
        secondaryCtaLabel: 'Categories',
        secondaryCtaHref: '/category',
        imageUrl: '/images/placeholders/hero-editorial.svg',
        mobileImageUrl: '/images/placeholders/hero-editorial.svg',
    }
]

const defaultBannerSettings: BannerSettings = {
    slides: defaultSlides,
    announcement_bar_enabled: false,
    announcement_text: '',
    announcement_link_label: '',
    announcement_link_href: '',
    announcement_background: '#000000',
    announcement_text_color: '#FFFFFF',
    promise_kicker_text: 'The gadget.ivo Promise',
    promise_title: 'Genuine Gadgets. Real Support.',
    promise_description: 'Every product at gadget.ivo is sourced from authorised distributors, quality-checked before dispatch and backed by warranty. Have a question? Our team is one WhatsApp message away.',
    promise_image_url: '/images/placeholders/brand-story.svg',
    promise_cta_label: 'Shop New Arrivals',
    promise_cta_href: '/products?sort=new',
    promise_secondary_cta_label: 'Our Story',
    promise_secondary_cta_href: '/about',
    category_showcase: {
        sectionTitle: 'Shop by Category',
        mode: 'categories_with_promo',
        promoCard: {
            name: 'Under ₹999',
            href: '/products?maxPrice=999',
            description: 'Chargers, cables, cases and everyday add-ons under ₹999.',
            image: '/images/placeholders/cat-accessories.svg',
        },
        customCards: [
            {
                name: 'Audio',
                href: '/category/audio',
                description: 'True-wireless earbuds, neckbands and Bluetooth speakers.',
                image: '/images/placeholders/cat-audio.svg',
            },
            {
                name: 'Wearables',
                href: '/category/wearables',
                description: 'Smartwatches and fitness bands with health tracking.',
                image: '/images/placeholders/cat-wearables.svg',
            },
            {
                name: 'Chargers & Power',
                href: '/category/power',
                description: 'Fast chargers, power banks and cables.',
                image: '/images/placeholders/cat-power.svg',
            },
            {
                name: 'Accessories',
                href: '/category/accessories',
                description: 'Cases, screen guards, stands and more.',
                image: '/images/placeholders/cat-accessories.svg',
            },
        ],
    },
}

function normalizeShowcaseCard(
    row: Partial<CategoryShowcaseCard> | undefined,
    fallback: CategoryShowcaseCard
): CategoryShowcaseCard {
    return {
        name: pickEditableText(row?.name, fallback.name),
        href: pickEditableText(row?.href, fallback.href),
        description: pickEditableText(row?.description, fallback.description),
        image: normalizeText(row?.image, fallback.image),
    }
}

function parseCategoryShowcase(raw: unknown): CategoryShowcaseSettings {
    const defaults = defaultBannerSettings.category_showcase
    let obj: Partial<CategoryShowcaseSettings> | null = null

    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        obj = raw as Partial<CategoryShowcaseSettings>
    } else if (typeof raw === 'string' && raw.trim()) {
        try {
            const parsed = JSON.parse(raw)
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                obj = parsed as Partial<CategoryShowcaseSettings>
            }
        } catch {
            obj = null
        }
    }

    const rawMode = obj?.mode
    const mode: CategoryShowcaseMode =
        rawMode === 'categories_with_promo' || rawMode === 'categories_only' || rawMode === 'custom_cards'
            ? rawMode
            : defaults.mode

    const rawCustomCards = Array.isArray(obj?.customCards) ? obj.customCards : []
    const customCards = defaults.customCards.map((fallbackCard, index) => {
        const candidate = rawCustomCards[index]
        return normalizeShowcaseCard(
            candidate && typeof candidate === 'object' ? (candidate as Partial<CategoryShowcaseCard>) : undefined,
            fallbackCard
        )
    })

    const promoSource =
        obj?.promoCard && typeof obj.promoCard === 'object'
            ? (obj.promoCard as Partial<CategoryShowcaseCard>)
            : undefined

    return {
        sectionTitle: normalizeText(obj?.sectionTitle, defaults.sectionTitle),
        mode,
        promoCard: normalizeShowcaseCard(promoSource, defaults.promoCard),
        customCards,
    }
}

function normalizeText(value: string | null | undefined, fallback = '') {
    const normalized = value?.trim()
    return normalized || fallback
}

// Preserve explicit empty strings ("") submitted by admins so optional UI elements can be cleared/hidden.
function pickEditableText(value: string | null | undefined, fallback = '') {
    if (typeof value === 'string') {
        return value.trim()
    }
    return fallback
}

function normalizeSlide(row: Partial<HomepageSlide>, index: number): HomepageSlide {
    const imageUrl = normalizeText(row.imageUrl, defaultSlides[0].imageUrl)
    return {
        id: normalizeText(row.id, `hero-${index + 1}`),
        badgeText: pickEditableText(row.badgeText, defaultSlides[0].badgeText),
        title: normalizeText(row.title, defaultSlides[0].title),
        highlightText: pickEditableText(row.highlightText, defaultSlides[0].highlightText),
        description: pickEditableText(row.description, defaultSlides[0].description),
        ctaLabel: pickEditableText(row.ctaLabel, defaultSlides[0].ctaLabel),
        ctaHref: pickEditableText(row.ctaHref, defaultSlides[0].ctaHref),
        secondaryCtaLabel: pickEditableText(row.secondaryCtaLabel, defaultSlides[0].secondaryCtaLabel),
        secondaryCtaHref: pickEditableText(row.secondaryCtaHref, defaultSlides[0].secondaryCtaHref),
        imageUrl,
        mobileImageUrl: normalizeText(row.mobileImageUrl, imageUrl),
    }
}

function getFallbackSlides(row?: AppSettingsBannerRow | null): HomepageSlide[] {
    if (!row) return defaultSlides

    return [
        normalizeSlide({
            id: 'hero-1',
            badgeText: row.hero_badge_text ?? undefined,
            title: row.hero_title ?? undefined,
            highlightText: row.hero_highlight_text ?? undefined,
            description: row.hero_description ?? undefined,
            ctaLabel: row.hero_cta_label ?? undefined,
            ctaHref: row.hero_cta_href ?? undefined,
            imageUrl: row.hero_image_url ?? undefined,
            mobileImageUrl: row.hero_image_url ?? undefined,
        }, 0),
    ]
}

function parseSlides(raw: unknown, row?: AppSettingsBannerRow | null): HomepageSlide[] {
    const slides = Array.isArray(raw)
        ? raw
        : typeof raw === 'string'
            ? (() => {
                try {
                    const parsed = JSON.parse(raw)
                    return Array.isArray(parsed) ? parsed : []
                } catch {
                    return []
                }
            })()
            : []

    if (slides.length === 0) {
        return getFallbackSlides(row)
    }

    return slides
        .slice(0, 5)
        .map((slide, index) => normalizeSlide((slide || {}) as Partial<HomepageSlide>, index))
}

export async function getBannerSettings(): Promise<BannerSettings> {
    await requireActionPermission('manage_settings')
    const supabase = await createClient()

    const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .limit(1)
        .maybeSingle<AppSettingsBannerRow>()

    if (error || !data) {
        return defaultBannerSettings
    }

    return {
        slides: parseSlides(data.homepage_slides, data),
        announcement_bar_enabled: data.announcement_bar_enabled ?? defaultBannerSettings.announcement_bar_enabled,
        announcement_text: normalizeText(data.announcement_text),
        announcement_link_label: normalizeText(data.announcement_link_label),
        announcement_link_href: normalizeText(data.announcement_link_href),
        announcement_background: normalizeText(data.announcement_background, defaultBannerSettings.announcement_background),
        announcement_text_color: normalizeText(data.announcement_text_color, defaultBannerSettings.announcement_text_color),
        promise_kicker_text: pickEditableText(data.promise_kicker_text, defaultBannerSettings.promise_kicker_text),
        promise_title: normalizeText(data.promise_title, defaultBannerSettings.promise_title),
        promise_description: pickEditableText(data.promise_description, defaultBannerSettings.promise_description),
        promise_image_url: normalizeText(data.promise_image_url, defaultBannerSettings.promise_image_url),
        promise_cta_label: pickEditableText(data.promise_cta_label, defaultBannerSettings.promise_cta_label),
        promise_cta_href: pickEditableText(data.promise_cta_href, defaultBannerSettings.promise_cta_href),
        promise_secondary_cta_label: pickEditableText(
            data.promise_secondary_cta_label,
            defaultBannerSettings.promise_secondary_cta_label
        ),
        promise_secondary_cta_href: pickEditableText(
            data.promise_secondary_cta_href,
            defaultBannerSettings.promise_secondary_cta_href
        ),
        category_showcase: parseCategoryShowcase(data.category_showcase),
    }
}

export async function updateBannerSettings(formData: FormData) {
    await requireActionPermission('manage_settings')
    const supabase = await createClient()

    const { data: current, error: currentError } = await supabase
        .from('app_settings')
        .select('id')
        .limit(1)
        .maybeSingle<{ id: string }>()

    if (currentError || !current?.id) {
        return { success: false, error: 'Settings not initialized.' }
    }

    let slides = defaultSlides
    const rawSlides = formData.get('homepage_slides')
    if (typeof rawSlides === 'string' && rawSlides.trim()) {
        try {
            slides = parseSlides(JSON.parse(rawSlides))
        } catch {
            return { success: false, error: 'Slides payload is invalid.' }
        }
    }

    let categoryShowcase = defaultBannerSettings.category_showcase
    const rawShowcase = formData.get('category_showcase')
    if (typeof rawShowcase === 'string' && rawShowcase.trim()) {
        try {
            categoryShowcase = parseCategoryShowcase(JSON.parse(rawShowcase))
        } catch {
            return { success: false, error: 'Category showcase payload is invalid.' }
        }
    }

    const primarySlide = slides[0] || defaultSlides[0]

    const basePayload = {
        homepage_slides: slides,
        announcement_bar_enabled: formData.get('announcement_bar_enabled') === 'true',
        announcement_text: normalizeText(formData.get('announcement_text') as string | null),
        announcement_link_label: normalizeText(formData.get('announcement_link_label') as string | null),
        announcement_link_href: normalizeText(formData.get('announcement_link_href') as string | null),
        announcement_background: normalizeText(formData.get('announcement_background') as string | null, defaultBannerSettings.announcement_background),
        announcement_text_color: normalizeText(formData.get('announcement_text_color') as string | null, defaultBannerSettings.announcement_text_color),
        promise_kicker_text: pickEditableText(formData.get('promise_kicker_text') as string | null, defaultBannerSettings.promise_kicker_text),
        promise_title: normalizeText(formData.get('promise_title') as string | null, defaultBannerSettings.promise_title),
        promise_description: pickEditableText(formData.get('promise_description') as string | null, defaultBannerSettings.promise_description),
        promise_image_url: normalizeText(formData.get('promise_image_url') as string | null, defaultBannerSettings.promise_image_url),
        hero_badge_text: primarySlide.badgeText,
        hero_title: primarySlide.title,
        hero_highlight_text: primarySlide.highlightText,
        hero_description: primarySlide.description,
        hero_cta_label: primarySlide.ctaLabel,
        hero_cta_href: primarySlide.ctaHref,
        hero_image_url: primarySlide.imageUrl,
        updated_at: new Date().toISOString(),
    }

    const promiseCtaPayload = {
        promise_cta_label: pickEditableText(formData.get('promise_cta_label') as string | null, defaultBannerSettings.promise_cta_label),
        promise_cta_href: pickEditableText(formData.get('promise_cta_href') as string | null, defaultBannerSettings.promise_cta_href),
        promise_secondary_cta_label: pickEditableText(
            formData.get('promise_secondary_cta_label') as string | null,
            defaultBannerSettings.promise_secondary_cta_label
        ),
        promise_secondary_cta_href: pickEditableText(
            formData.get('promise_secondary_cta_href') as string | null,
            defaultBannerSettings.promise_secondary_cta_href
        ),
    }

    type OptionalGroup = 'category_showcase' | 'promise_cta'
    const omittedGroups = new Set<OptionalGroup>()
    let updateError: { code?: string | null; message?: string | null } | null = null

    // Retry while dropping unapplied migration columns so ERP updates still work before SQL runs.
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const payload: Record<string, unknown> = { ...basePayload }
        if (!omittedGroups.has('promise_cta')) {
            Object.assign(payload, promiseCtaPayload)
        }
        if (!omittedGroups.has('category_showcase')) {
            payload.category_showcase = categoryShowcase
        }

        const { error } = await supabase
            .from('app_settings')
            .update(payload)
            .eq('id', current.id)

        if (!error) {
            updateError = null
            break
        }

        updateError = error
        const message = error.message || ''
        const isMissingColumn =
            error.code === '42703' ||
            error.code === 'PGRST204' ||
            /category_showcase|promise_.*cta_/i.test(message)

        if (!isMissingColumn) {
            return { success: false, error: error.message }
        }

        if (/category_showcase/i.test(message) && !omittedGroups.has('category_showcase')) {
            omittedGroups.add('category_showcase')
            continue
        }
        if (/promise_.*cta_/i.test(message) && !omittedGroups.has('promise_cta')) {
            omittedGroups.add('promise_cta')
            continue
        }
        if (!omittedGroups.has('category_showcase')) {
            omittedGroups.add('category_showcase')
            continue
        }
        if (!omittedGroups.has('promise_cta')) {
            omittedGroups.add('promise_cta')
            continue
        }
        break
    }

    if (updateError) {
        return { success: false, error: updateError.message || 'Could not update banner settings.' }
    }

    const missingNotes: string[] = []
    if (omittedGroups.has('promise_cta')) {
        missingNotes.push('Brand Promise CTA buttons need 20261211_add_banner_cta_fields.sql')
    }
    if (omittedGroups.has('category_showcase')) {
        missingNotes.push('Shop by Category Showcase needs 20261214_add_category_showcase_settings.sql')
    }
    const warning =
        missingNotes.length > 0
            ? `Banner changes saved, except: ${missingNotes.join('; ')}. Run those migrations in Supabase.`
            : undefined

    revalidatePath('/admin/banners')
    revalidatePath('/admin/settings')
    revalidatePath('/')
    revalidatePath('/category')
    await revalidateStorefront(['settings'])
    return { success: true, warning }
}
