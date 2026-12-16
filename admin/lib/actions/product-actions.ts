'use server'

import { requireActionPermission } from '@/lib/auth'
import { createClient } from '@/lib/supabase'
import { revalidatePath } from 'next/cache'
import { revalidateStorefront } from '@/lib/storefront-revalidate'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { logAudit } from '@/lib/audit'

const NullishOptionalStringSchema = z.preprocess(
    (value) => (value === null || value === undefined ? undefined : value),
    z.string().trim().optional()
)

const NullishUuidSchema = z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? null : value),
    z.string().uuid().nullable().optional()
)

const NullableOptionalNumberSchema = z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? null : value),
    z.coerce.number().nonnegative().nullable().optional()
)

const NonNegativeIntSchema = (defaultValue: number) =>
    z.preprocess(
        (value) => (value === '' || value === null || value === undefined ? defaultValue : value),
        z.coerce.number().int().nonnegative()
    )

const normalizeProductSlug = (value?: string | null) => {
    return (value || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

const BaseProductSchema = z.object({
    title: z.preprocess(
        (value) => (typeof value === 'string' ? value.trim() : ''),
        z.string().min(1, 'Title is required')
    ),
    slug: z.preprocess(
        (value) => normalizeProductSlug(typeof value === 'string' ? value : null),
        z.string().min(1, 'Slug is required')
    ),
    price: z.preprocess(
        (value) => (value === '' || value === null || value === undefined ? 0 : value),
        z.coerce.number().nonnegative('Price must be ≥ 0')
    ),
    compare_at_price: NullableOptionalNumberSchema,
    cost_price: NullableOptionalNumberSchema,
    quantity: NonNegativeIntSchema(0),
    reorder_point: NonNegativeIntSchema(10),
    category_id: NullishUuidSchema,
    sku: NullishOptionalStringSchema,
})

const VALID_PRODUCT_STATUSES = new Set(['draft', 'active', 'archived'])
const VALID_PRODUCT_GENDERS = new Set(['Men', 'Women', 'Kids', 'Unisex'])

const normalizeOptionalText = (value: FormDataEntryValue | null) => {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
}

const normalizeProductStatus = (value: FormDataEntryValue | null) => {
    const normalized = typeof value === 'string' ? value.trim().toLowerCase() : ''
    return VALID_PRODUCT_STATUSES.has(normalized) ? normalized : 'draft'
}

const normalizeProductGender = (value: FormDataEntryValue | null) => {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    if (!trimmed) return null
    const matched = Array.from(VALID_PRODUCT_GENDERS).find(
        (allowed) => allowed.toLowerCase() === trimmed.toLowerCase()
    )
    return matched ?? null
}

const parseCustomizationTemplate = (value: FormDataEntryValue | null) => {
    if (typeof value !== 'string' || !value.trim()) return {}
    try {
        const parsed = JSON.parse(value)
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
        return {}
    }
}

const buildFallbackSku = () => {
    const timePart = Date.now().toString(36).toUpperCase()
    const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase()
    return `LL-${timePart}-${randomPart}`
}

const formatDbWriteError = (
    error: { code?: string | null; message?: string | null; details?: string | null },
    fallback: string
) => {
    const message = error.message || fallback
    const fullText = `${message} ${error.details || ''}`

    if (error.code === '23505') {
        if (/products_slug_key|slug/i.test(fullText)) {
            return 'A product with this URL slug already exists. Change the Slug in Basic Info and try again.'
        }
        if (/product_variants_sku_key|sku/i.test(fullText)) {
            return 'That SKU already exists on another variant. Use a unique SKU or leave SKU blank to auto-generate one.'
        }
        if (/product_variants_barcode_key|barcode/i.test(fullText)) {
            return 'That barcode is already assigned to another variant.'
        }
    }

    return message
}

const normalizeSku = (value?: string | null) => {
    const trimmed = (value || '').trim()
    return trimmed.length > 0 ? trimmed : undefined
}

const normalizeVariantIdentityToken = (value?: string | null) => {
    return (value || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

const getVariantSellableStatus = (productStatus?: string | null) => {
    switch ((productStatus || '').trim().toLowerCase()) {
        case 'active':
            return 'sellable'
        case 'archived':
            return 'archived'
        default:
            return 'draft'
    }
}

const getVariantIsActive = (productStatus?: string | null) => {
    return (productStatus || '').trim().toLowerCase() === 'active'
}

const buildVariantIdentity = (
    optionDefinitions: ProductOptionInput[] = [],
    variantOptions: Record<string, string> = {}
) => {
    const normalizedOptionLookup = new Map<string, string>()

    Object.entries(variantOptions).forEach(([name, value]) => {
        const trimmedName = name.trim()
        const trimmedValue = value?.trim()

        if (!trimmedName || !trimmedValue) {
            return
        }

        normalizedOptionLookup.set(trimmedName, trimmedValue)
    })

    const orderedSelections = optionDefinitions
        .map((option) => {
            const optionName = option.name?.trim()
            const optionValue = optionName ? normalizedOptionLookup.get(optionName) : undefined

            if (!optionName || !optionValue) {
                return null
            }

            return [optionName, optionValue] as const
        })
        .filter(Boolean) as Array<readonly [string, string]>

    if (orderedSelections.length === 0) {
        return {
            title: 'Default Variant',
            optionSignature: null as string | null,
        }
    }

    return {
        title: orderedSelections.map(([, value]) => value).join(' / '),
        optionSignature: JSON.stringify(
            orderedSelections.map(([name, value]) => [
                normalizeVariantIdentityToken(name),
                normalizeVariantIdentityToken(value),
            ])
        ),
    }
}

const toFloat = (value?: string | number | null) => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0
    }

    const parsed = Number.parseFloat(value || '0')
    return Number.isFinite(parsed) ? parsed : 0
}

const toNullableFloat = (value?: string | number | null) => {
    if (value === null || value === undefined || value === '') {
        return null
    }

    const parsed = toFloat(value)
    return Number.isFinite(parsed) ? parsed : null
}

const toInt = (value?: string | number | null, fallback = 0) => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? Math.trunc(value) : fallback
    }

    const parsed = Number.parseInt(value || '', 10)
    return Number.isFinite(parsed) ? parsed : fallback
}

const normalizeOptions = (options: ProductOptionInput[] = []) => {
    return options
        .map((option) => ({
            id: option.id,
            name: (option.name || '').trim(),
            values: Array.isArray(option.values)
                ? option.values.map((value) => (value || '').trim()).filter(Boolean)
                : [],
        }))
        .filter((option) => option.name.length > 0 && option.values.length > 0)
}

const normalizeVariants = (variants: ProductVariantInput[] = []) => {
    return variants.map((variant) => ({
        ...variant,
        sku: typeof variant.sku === 'string' ? variant.sku : null,
        barcode: typeof variant.barcode === 'string' ? variant.barcode : null,
        bin_location: typeof variant.bin_location === 'string' ? variant.bin_location : null,
        weight_unit: typeof variant.weight_unit === 'string' ? variant.weight_unit : null,
        dimension_unit: typeof variant.dimension_unit === 'string' ? variant.dimension_unit : null,
        images: Array.isArray(variant.images)
            ? variant.images.filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
            : [],
        allow_preorder: typeof variant.allow_preorder === 'boolean' ? variant.allow_preorder : false,
    }))
}

const parseProductPayload = (formData: FormData) => {
    const optionsJSON = formData.get('options')
    const variantsJSON = formData.get('variants')

    let options: ProductOptionInput[] = []
    let variants: ProductVariantInput[] = []

    try {
        if (typeof optionsJSON === 'string' && optionsJSON) {
            options = normalizeOptions(JSON.parse(optionsJSON))
        }

        if (typeof variantsJSON === 'string' && variantsJSON) {
            variants = normalizeVariants(JSON.parse(variantsJSON))
        }
    } catch (error) {
        console.error('Error parsing options/variants JSON', error)
    }

    return { options, variants }
}

const getErrorMessage = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message) {
        return error.message
    }

    if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
        return error.message
    }

    return fallback
}

const getDefaultLocationId = async (supabase: Awaited<ReturnType<typeof createClient>>) => {
    const { data: location, error } = await supabase
        .from('locations')
        .select('id')
        .limit(1)
        .maybeSingle()

    if (error) {
        console.error('Error fetching default location:', error)
        return null
    }

    if (location?.id) {
        return location.id
    }

    const { data: createdLocation, error: createError } = await supabase
        .from('locations')
        .insert({ name: 'Main Warehouse', is_active: true })
        .select('id')
        .single()

    if (createError) {
        console.error('Error creating default location:', createError)
        return null
    }

    return createdLocation?.id ?? null
}

async function saveVariantRecord(
    supabase: Awaited<ReturnType<typeof createClient>>,
    variantPayload: Record<string, unknown>,
    explicitSku: string | undefined,
    mode: 'insert' | 'upsert'
): Promise<{ id: string }> {
    const payload = explicitSku ? { ...variantPayload, sku: explicitSku } : { ...variantPayload }
    const query =
        mode === 'insert'
            ? supabase.from('product_variants').insert(payload).select('id').single()
            : supabase.from('product_variants').upsert(payload).select('id').single()

    const { data, error } = await query
    if (!error && data) {
        return data
    }

    // If auto-generated SKU failed due to out-of-sync sequence (23505) or missing DB default (23502),
    // retry once with a collision-safe client-generated SKU so blank-SKU creation still succeeds.
    const canRetryWithGeneratedSku =
        !explicitSku &&
        error &&
        (error.code === '23505' || error.code === '23502')

    if (canRetryWithGeneratedSku) {
        const retryPayload = { ...variantPayload, sku: buildFallbackSku() }
        const retryQuery =
            mode === 'insert'
                ? supabase.from('product_variants').insert(retryPayload).select('id').single()
                : supabase.from('product_variants').upsert(retryPayload).select('id').single()
        const { data: retryData, error: retryError } = await retryQuery
        if (!retryError && retryData) {
            return retryData
        }
        if (retryError) {
            throw new Error(formatDbWriteError(retryError, 'Unable to save product variant.'))
        }
    }

    if (error) {
        throw new Error(formatDbWriteError(error, 'Unable to save product variant.'))
    }

    throw new Error('Unable to save product variant.')
}

function parseProductSubmission(formData: FormData, isUpdate: boolean) {
    const { options, variants } = parseProductPayload(formData)

    if (options.length > 0 && variants.length === 0) {
        return { error: 'At least one variant is required when product options are defined.' as const }
    }

    const parsed = BaseProductSchema.safeParse({
        title: formData.get('title'),
        slug: formData.get('slug'),
        price: formData.get('price'),
        compare_at_price: formData.get('compare_at_price'),
        cost_price: formData.get('cost_price'),
        quantity: formData.get('quantity'),
        reorder_point: formData.get('reorder_point'),
        category_id: formData.get('category_id') || null,
        sku: formData.get('sku'),
    })

    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message || 'Invalid product data' }
    }

    const rawTags = formData.get('tags')
    const tags =
        typeof rawTags === 'string' && rawTags.trim()
            ? rawTags.split(',').map((t) => t.trim()).filter(Boolean)
            : []

    const rawFeatures = formData.get('features')
    const features =
        typeof rawFeatures === 'string' && rawFeatures.trim()
            ? rawFeatures.split('\n').map((f) => f.trim()).filter(Boolean)
            : []

    const product: Record<string, unknown> = {
        title: parsed.data.title,
        slug: parsed.data.slug,
        description: normalizeOptionalText(formData.get('description')),
        category_id: parsed.data.category_id ?? null,
        tags,
        vendor: normalizeOptionalText(formData.get('vendor')),
        status: normalizeProductStatus(formData.get('status')),
        seo_title: normalizeOptionalText(formData.get('seo_title')),
        seo_description: normalizeOptionalText(formData.get('seo_description')),
        brand: normalizeOptionalText(formData.get('brand')) ?? (isUpdate ? null : 'gadget.ivo'),
        hs_code: normalizeOptionalText(formData.get('hs_code')),
        origin_country: normalizeOptionalText(formData.get('origin_country')) ?? (isUpdate ? null : 'India'),
        material: normalizeOptionalText(formData.get('material')),
        care_instructions: normalizeOptionalText(formData.get('care_instructions')),
        is_featured: formData.get('is_featured') === 'on',
        features,
        gender: normalizeProductGender(formData.get('gender')),
        collection: normalizeOptionalText(formData.get('collection')),
        is_customizable: formData.get('is_customizable') === 'on',
        customization_template: parseCustomizationTemplate(formData.get('customization_template')),
        warranty_period: normalizeOptionalText(formData.get('warranty_period')),
        shipping_class: normalizeOptionalText(formData.get('shipping_class')) || 'standard',
        return_policy: normalizeOptionalText(formData.get('return_policy')),
        is_free_delivery: formData.get('is_free_delivery') === 'on',
        ...(isUpdate ? { updated_at: new Date().toISOString() } : {}),
    }

    return {
        options,
        variants,
        parsed: parsed.data,
        product,
    }
}

async function saveProductRowWithOptionalColumnFallback(
    supabase: Awaited<ReturnType<typeof createClient>>,
    product: Record<string, unknown>,
    existingId?: string
): Promise<{ id: string } | { error: string }> {
    const optionalColumns = ['is_free_delivery', 'hs_code'] as const
    const stripped = new Set<string>()

    for (let attempt = 0; attempt <= optionalColumns.length; attempt += 1) {
        const payload: Record<string, unknown> = { ...product }
        for (const col of stripped) {
            delete payload[col]
        }

        const result = existingId
            ? await supabase.from('products').update(payload).eq('id', existingId).select('id').single()
            : await supabase.from('products').insert(payload).select('id').single()

        if (!result.error && result.data) {
            return { id: result.data.id }
        }

        const err = result.error
        if (!err) {
            return { error: 'Unable to save product.' }
        }

        const isMissingColumn = err.code === '42703' || err.code === 'PGRST204'
        if (!isMissingColumn) {
            return { error: formatDbWriteError(err, 'Unable to save product.') }
        }

        const matchingOptional = optionalColumns.find(
            (col) => !stripped.has(col) && (err.message || '').includes(col)
        ) || optionalColumns.find((col) => !stripped.has(col))

        if (!matchingOptional) {
            return { error: formatDbWriteError(err, 'Unable to save product.') }
        }
        stripped.add(matchingOptional)
    }

    return { error: 'Unable to save product.' }
}

async function syncProductMedia(
    supabase: Awaited<ReturnType<typeof createClient>>,
    productId: string,
    imagesEntry: FormDataEntryValue | null,
    replaceExisting: boolean
) {
    if (typeof imagesEntry !== 'string' || !imagesEntry.trim()) {
        return
    }

    try {
        const parsedImages = JSON.parse(imagesEntry)
        const images = Array.isArray(parsedImages)
            ? parsedImages.filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
            : []

        if (replaceExisting) {
            const { error: deleteError } = await supabase.from('product_media').delete().eq('product_id', productId)
            if (deleteError) console.error('Error clearing existing media:', deleteError)
        }

        if (images.length > 0) {
            const mediaInserts = images.map((url, index) => ({
                product_id: productId,
                media_url: url,
                position: index + 1,
                media_type: 'image',
            }))
            const { error: mediaError } = await supabase.from('product_media').insert(mediaInserts)
            if (mediaError) console.error('Error adding media:', mediaError)
        }
    } catch (error) {
        console.error('Error parsing images JSON:', error)
    }
}

async function syncVariantInventory(
    supabase: Awaited<ReturnType<typeof createClient>>,
    variantId: string,
    locationId: string | null,
    quantity: string | number | null | undefined,
    reorderPoint: string | number | null | undefined,
    binLocation: string | null | undefined
) {
    if (!locationId) {
        return
    }

    const { data: existingInventory, error: existingInventoryError } = await supabase
        .from('inventory_items')
        .select('id')
        .eq('variant_id', variantId)
        .eq('location_id', locationId)
        .single()

    if (existingInventoryError && existingInventoryError.code !== 'PGRST116') {
        throw existingInventoryError
    }

    const inventoryPayload = {
        variant_id: variantId,
        location_id: locationId,
        available_quantity: toInt(quantity, 0),
        reorder_point: toInt(reorderPoint, 10),
        bin_location: binLocation || null,
    }

    if (existingInventory?.id) {
        const { error } = await supabase
            .from('inventory_items')
            .update({
                available_quantity: inventoryPayload.available_quantity,
                reorder_point: inventoryPayload.reorder_point,
                bin_location: inventoryPayload.bin_location,
            })
            .eq('id', existingInventory.id)

        if (error) {
            throw error
        }

        return
    }

    const { error } = await supabase.from('inventory_items').insert(inventoryPayload)

    if (error) {
        throw error
    }
}

async function syncVariantMedia(
    supabase: Awaited<ReturnType<typeof createClient>>,
    variantId: string,
    images: string[] = []
) {
    const { error: deleteError } = await supabase.from('variant_media').delete().eq('variant_id', variantId)

    if (deleteError) {
        throw deleteError
    }

    if (images.length === 0) {
        return
    }

    const mediaInserts = images.map((url, index) => ({
        variant_id: variantId,
        media_url: url,
        position: index + 1,
    }))

    const { error } = await supabase.from('variant_media').insert(mediaInserts)

    if (error) {
        throw error
    }
}

async function syncProductOptionsAndVariants(
    supabase: Awaited<ReturnType<typeof createClient>>,
    productId: string,
    options: ProductOptionInput[],
    variants: ProductVariantInput[],
    productStatus?: string | null
) {
    if (options.length > 0 && variants.length === 0) {
        throw new Error('At least one variant is required when product options are defined.')
    }

    const { data: existingOptions, error: existingOptionsError } = await supabase
        .from('product_options')
        .select(`
            id,
            name,
            product_option_values (
                id,
                value
            )
        `)
        .eq('product_id', productId)

    if (existingOptionsError) {
        throw existingOptionsError
    }

    const { data: existingVariants, error: existingVariantsError } = await supabase
        .from('product_variants')
        .select('id, option_signature, title, sku')
        .eq('product_id', productId)

    if (existingVariantsError) {
        throw existingVariantsError
    }

    const optionRows = (existingOptions || []) as ExistingOptionRow[]
    const variantRows = (existingVariants || []) as ExistingVariantRow[]
    const optionValueLookup = new Map<string, string>()
    const syncedOptionIds = new Set<string>()
    const syncedVariantIds = new Set<string>()
    const locationId = await getDefaultLocationId(supabase)

    for (let optionIndex = 0; optionIndex < options.length; optionIndex += 1) {
        const option = options[optionIndex]
        const matchingOption = optionRows.find((row) => row.id === option.id) || optionRows.find((row) => row.name === option.name)

        const optionPayload = {
            ...(matchingOption?.id ? { id: matchingOption.id } : {}),
            product_id: productId,
            name: option.name,
            position: optionIndex + 1,
        }

        const { data: savedOption, error: optionError } = await supabase
            .from('product_options')
            .upsert(optionPayload)
            .select('id, name')
            .single()

        if (optionError || !savedOption) {
            throw optionError || new Error(`Unable to save option ${option.name}.`)
        }

        syncedOptionIds.add(savedOption.id)

        const existingValues = matchingOption?.product_option_values || []
        const syncedValueIds = new Set<string>()

        for (let valueIndex = 0; valueIndex < option.values.length; valueIndex += 1) {
            const value = option.values[valueIndex]
            const matchingValue = existingValues.find((row) => row.value === value)
            const valuePayload = {
                ...(matchingValue?.id ? { id: matchingValue.id } : {}),
                option_id: savedOption.id,
                value,
                position: valueIndex + 1,
            }

            const { data: savedValue, error: valueError } = await supabase
                .from('product_option_values')
                .upsert(valuePayload)
                .select('id, value')
                .single()

            if (valueError || !savedValue) {
                throw valueError || new Error(`Unable to save option value ${value}.`)
            }

            syncedValueIds.add(savedValue.id)
            optionValueLookup.set(`${savedOption.name}::${savedValue.value}`, savedValue.id)
        }

        const removedValueIds = existingValues
            .map((row) => row.id)
            .filter((id) => !syncedValueIds.has(id))

        if (removedValueIds.length > 0) {
            const { error } = await supabase.from('product_option_values').delete().in('id', removedValueIds)
            if (error) {
                throw error
            }
        }
    }

    const removedOptionIds = optionRows
        .map((row) => row.id)
        .filter((id) => !syncedOptionIds.has(id))

    if (removedOptionIds.length > 0) {
        const { error } = await supabase.from('product_options').delete().in('id', removedOptionIds)
        if (error) {
            throw error
        }
    }

    const { error: resetDefaultError } = await supabase
        .from('product_variants')
        .update({ is_default: false })
        .eq('product_id', productId)
        .eq('is_default', true)

    if (resetDefaultError) {
        throw resetDefaultError
    }

    for (const [variantIndex, variant] of variants.entries()) {
        const variantIdentity = buildVariantIdentity(options, variant.options || {})
        
        if (options.length > 0 && !variantIdentity.optionSignature) {
            throw new Error(`Variant "${variant.title || variant.sku}" is missing valid options for the product.`)
        }

        const matchingVariant = variantRows.find((row) => row.id === variant.id)
            || variantRows.find((row) => row.option_signature && row.option_signature === variantIdentity.optionSignature)
            || variantRows.find((row) => row.title && row.title === variantIdentity.title)
        const explicitSku = normalizeSku(variant.sku) ?? matchingVariant?.sku ?? undefined
        const variantPayload = {
            ...(matchingVariant?.id ? { id: matchingVariant.id } : {}),
            product_id: productId,
            title: variantIdentity.title,
            option_signature: variantIdentity.optionSignature,
            sellable_status: getVariantSellableStatus(productStatus),
            is_default: variantIndex === 0,
            variant_rank: variantIndex,
            barcode: variant.barcode?.trim() || null,
            price: Math.max(0, toFloat(variant.price)),
            compare_at_price: toNullableFloat(variant.compare_at_price),
            cost_price: toNullableFloat(variant.cost_price),
            weight_value: toNullableFloat(variant.weight_value),
            weight_unit: variant.weight_unit || 'g',
            dimension_length: toNullableFloat(variant.dimension_length),
            dimension_width: toNullableFloat(variant.dimension_width),
            dimension_height: toNullableFloat(variant.dimension_height),
            dimension_unit: variant.dimension_unit || 'cm',
            allow_preorder: variant.allow_preorder ?? false,
            is_active: getVariantIsActive(productStatus),
        }

        const savedVariant = await saveVariantRecord(supabase, variantPayload, explicitSku, 'upsert')

        syncedVariantIds.add(savedVariant.id)

        const { error: deleteLinksError } = await supabase
            .from('variant_option_values')
            .delete()
            .eq('variant_id', savedVariant.id)

        if (deleteLinksError) {
            throw deleteLinksError
        }

        const optionLinks = Object.entries(variant.options || {})
            .map(([optionName, optionValue]) => optionValueLookup.get(`${optionName}::${optionValue}`))
            .filter((valueId): valueId is string => Boolean(valueId))
            .map((valueId) => ({
                variant_id: savedVariant.id,
                option_value_id: valueId,
            }))

        if (optionLinks.length > 0) {
            const { error } = await supabase.from('variant_option_values').insert(optionLinks)
            if (error) {
                throw error
            }
        }

        await syncVariantInventory(
            supabase,
            savedVariant.id,
            locationId,
            variant.quantity,
            variant.reorder_point,
            variant.bin_location
        )

        await syncVariantMedia(supabase, savedVariant.id, variant.images)
    }

    const removedVariantIds = variantRows
        .map((row) => row.id)
        .filter((id) => !syncedVariantIds.has(id))

    if (removedVariantIds.length > 0) {
        const { error } = await supabase.from('product_variants').delete().in('id', removedVariantIds)
        if (error) {
            throw error
        }
    }
}

type ProductOptionInput = {
    id?: string
    name: string
    values: string[]
}

type ProductVariantInput = {
    id?: string
    title?: string | null
    sku?: string | null
    barcode?: string | null
    price?: string | number | null
    compare_at_price?: string | number | null
    cost_price?: string | number | null
    quantity?: string | number | null
    reorder_point?: string | number | null
    bin_location?: string | null
    options?: Record<string, string>
    weight_value?: string | number | null
    weight_unit?: string | null
    dimension_length?: string | number | null
    dimension_width?: string | number | null
    dimension_height?: string | number | null
    dimension_unit?: string | null
    images?: string[]
    allow_preorder?: boolean | null
}

type ExistingOptionRow = {
    id: string
    name: string
    product_option_values?: Array<{
        id: string
        value: string
    }> | null
}

type ExistingVariantRow = {
    id: string
    option_signature?: string | null
    title?: string | null
    sku?: string | null
}

type SearchVariantsProductRow = {
    id: string
    title: string
    status?: string | null
    product_variants?: Array<{
        id: string
        title?: string | null
        sku?: string | null
        cost_price?: number | null
        price?: number | null
        is_active?: boolean | null
        inventory_items?: Array<{ available_quantity?: number | null }> | null
        variant_media?: Array<{ media_url?: string | null; position?: number | null }> | null
    }> | null
    product_media?: Array<{ media_url?: string | null; position?: number | null }> | null
}

type SearchVariantsSkuRow = {
    id: string
    title?: string | null
    sku?: string | null
    cost_price?: number | null
    price?: number | null
    is_active?: boolean | null
    inventory_items?: Array<{ available_quantity?: number | null }> | null
    variant_media?: Array<{ media_url?: string | null; position?: number | null }> | null
    products?: {
        id: string
        title?: string | null
        status?: string | null
        product_media?: Array<{ media_url?: string | null; position?: number | null }> | null
    } | null
}

type SearchVariantResult = {
    id: string
    title: string
    sku?: string | null
    price: number
    cost_price: number
    product_images: string[]
    is_active: boolean
    product_status: string | null
    available_quantity: number
}

export async function getCategories() {
    await requireActionPermission('manage_products')
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('categories')
        .select('id, name, parent_id, sort_order')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true })
    if (error) {
        console.error('Error fetching categories:', error)
        return []
    }
    return data
}

export async function getProducts(
    searchQuery: string = '',
    page: number = 1,
    limit: number = 10,
    categoryId: string = ''
) {
    await requireActionPermission(['manage_products', 'access_pos'])
    const supabase = await createClient()
    const from = (page - 1) * limit
    const to = from + limit - 1

    let query = supabase
        .from('products')
        .select(`
            *,
            categories ( id, name ),
            product_media ( media_url, position ),
            product_variants(price, sku, available_quantity:inventory_items(available_quantity))
        `, { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to)

    if (searchQuery) {
        query = query.ilike('title', `%${searchQuery}%`)
    }

    if (categoryId === 'uncategorized') {
        query = query.is('category_id', null)
    } else if (categoryId) {
        const { data: children } = await supabase
            .from('categories')
            .select('id')
            .eq('parent_id', categoryId)
        const categoryIds = [categoryId, ...(children || []).map((c) => c.id)]
        query = query.in('category_id', categoryIds)
    }

    const { data, error, count } = await query

    if (error) {
        console.error('Error fetching products:', error)
        return { data: [], count: 0, error: error.message }
    }

    return { data, count, error: null }
}

export async function deleteProduct(id: string) {
    const access = await requireActionPermission('manage_products')
    const supabase = await createClient()

    // 1. Get all variant IDs for this product
    const { data: variants } = await supabase.from('product_variants').select('id').eq('product_id', id)
    const variantIds = variants?.map(v => v.id) || []

    // 2. Delete variant dependencies
    if (variantIds.length > 0) {
        await supabase.from('cart_items').delete().in('variant_id', variantIds)
        await supabase.from('inventory_movements').delete().in('variant_id', variantIds)
        await supabase.from('inventory_items').delete().in('variant_id', variantIds)
        await supabase.from('variant_media').delete().in('variant_id', variantIds)
        await supabase.from('variant_option_values').delete().in('variant_id', variantIds)
        // Intentionally not deleting order_items so we don't destroy past orders.
    }

    // 3. Delete product dependencies
    await supabase.from('wishlist_items').delete().eq('product_id', id)
    await supabase.from('product_features').delete().eq('product_id', id)
    await supabase.from('product_media').delete().eq('product_id', id)
    await supabase.from('product_tags').delete().eq('product_id', id)
    await supabase.from('reviews').delete().eq('product_id', id)

    // 4. Delete options and their values
    const { data: options } = await supabase.from('product_options').select('id').eq('product_id', id)
    const optionIds = options?.map(o => o.id) || []
    if (optionIds.length > 0) {
        await supabase.from('product_option_values').delete().in('option_id', optionIds)
        await supabase.from('product_options').delete().in('id', optionIds)
    }

    // 5. Finally delete variants and the product itself
    if (variantIds.length > 0) {
        const { error: variantError } = await supabase.from('product_variants').delete().in('id', variantIds)
        if (variantError) return { success: false, error: 'Cannot delete product: It is likely linked to an existing order.' }
    }
    
    const { error } = await supabase.from('products').delete().eq('id', id)

    if (error) return { success: false, error: error.message }

    await logAudit({
        actorId: access.user?.id,
        action: 'product.delete',
        entityType: 'product',
        entityId: id,
    })

    revalidatePath('/admin/products')
    await revalidateStorefront(['catalog'])
    return { success: true }
}

export async function createProduct(formData: FormData) {
    await requireActionPermission('manage_products')
    const supabase = await createClient()
    const submission = parseProductSubmission(formData, false)

    if ('error' in submission) {
        return { error: submission.error }
    }

    const { options, variants, parsed, product } = submission

    // 1. Create Product
    const savedProduct = await saveProductRowWithOptionalColumnFallback(supabase, product)
    if ('error' in savedProduct) {
        console.error('Error creating product:', savedProduct.error)
        return { error: savedProduct.error }
    }

    // Basic logic: If we have options, we create them and the variants.
    // If NOT, we create a default single variant (Simple Product).
    const productStatus = String(product.status || 'draft')

    if (options.length > 0 && variants.length > 0) {
        try {
            await syncProductOptionsAndVariants(supabase, savedProduct.id, options, variants, productStatus)
        } catch (error: unknown) {
            console.error('Error creating product variants:', error)
            await supabase.from('products').delete().eq('id', savedProduct.id)
            return { error: getErrorMessage(error, 'Unable to save product variants.') }
        }
    } else {
        const variantPayload = {
            product_id: savedProduct.id,
            title: 'Default Variant',
            option_signature: null,
            sellable_status: getVariantSellableStatus(productStatus),
            is_default: true,
            variant_rank: 0,
            barcode: normalizeOptionalText(formData.get('barcode')),
            price: parsed.price,
            compare_at_price: parsed.compare_at_price || null,
            cost_price: parsed.cost_price || null,
            allow_preorder: formData.get('allow_preorder') === 'on',
            is_active: getVariantIsActive(productStatus),
        }

        try {
            const newVariant = await saveVariantRecord(supabase, variantPayload, normalizeSku(parsed.sku), 'insert')
            const locationId = await getDefaultLocationId(supabase)
            await syncVariantInventory(
                supabase,
                newVariant.id,
                locationId,
                parsed.quantity,
                parsed.reorder_point,
                normalizeOptionalText(formData.get('bin_location'))
            )
        } catch (error: unknown) {
            console.error('Error creating default variant/inventory:', error)
            await supabase.from('products').delete().eq('id', savedProduct.id)
            return { error: getErrorMessage(error, 'Unable to save default product variant.') }
        }
    }

    // 4. Handle Images (Product Level)
    await syncProductMedia(supabase, savedProduct.id, formData.get('images'), false)

    revalidatePath('/admin/products')
    await revalidateStorefront(['catalog'])
    redirect('/admin/products')
}

export async function searchVariants(query: string) {
    await requireActionPermission(['manage_products', 'manage_orders', 'manage_suppliers', 'access_pos'])
    const supabase = await createClient()

    const searchTerm = query.trim()
    if (!searchTerm) {
        return []
    }

    const [productResult, skuResult] = await Promise.all([
        supabase
            .from('products')
            .select(`
                id,
                title,
                status,
                product_variants (
                    id, title, sku, cost_price, price, is_active, inventory_items(available_quantity), variant_media(media_url, position)
                ),
                product_media (media_url, position)
            `)
            .ilike('title', `%${searchTerm}%`)
            .limit(10),
        supabase
            .from('product_variants')
            .select(`
                id,
                title,
                sku,
                cost_price,
                price,
                is_active,
                inventory_items(available_quantity),
                variant_media(media_url, position),
                products (
                    id,
                    title,
                    status,
                    product_media (media_url, position)
                )
            `)
            .ilike('sku', `%${searchTerm}%`)
            .limit(10),
    ])

    if (productResult.error) {
        console.error('Error searching variants by product:', productResult.error)
        return []
    }

    if (skuResult.error) {
        console.error('Error searching variants by sku:', skuResult.error)
    }

    const results: SearchVariantResult[] = []
    const seen = new Set<string>()

    ;(productResult.data as SearchVariantsProductRow[] | null)?.forEach((p) => {
        p.product_variants?.forEach((v) => {
            if (seen.has(v.id)) {
                return
            }

            seen.add(v.id)
            const variantLabel = v.title && v.title !== 'Default Variant' ? ` - ${v.title}` : ''
            const variantImages = v.variant_media
                ?.slice()
                .sort((left, right) => Number(left.position ?? 0) - Number(right.position ?? 0))
                .map((media) => media.media_url)
                .filter((value): value is string => Boolean(value)) || []
            const productImages = p.product_media
                ?.slice()
                .sort((left, right) => Number(left.position ?? 0) - Number(right.position ?? 0))
                .map((m) => m.media_url)
                .filter((value): value is string => Boolean(value)) || []

            results.push({
                id: v.id,
                title: `${p.title}${variantLabel}${v.sku ? ` (${v.sku})` : ''}`,
                sku: v.sku,
                price: v.price || 0,
                cost_price: v.cost_price || 0,
                product_images: variantImages.length > 0 ? variantImages : productImages,
                is_active: v.is_active !== false,
                product_status: p.status || null,
                available_quantity: (v.inventory_items || []).reduce((sum, item) => sum + Number(item.available_quantity || 0), 0),
            })
        })
    })

    ;(skuResult.data as SearchVariantsSkuRow[] | null)?.forEach((variant) => {
        if (seen.has(variant.id)) {
            return
        }

        seen.add(variant.id)
        const variantLabel = variant.title && variant.title !== 'Default Variant' ? ` - ${variant.title}` : ''
            const variantImages = variant.variant_media
                ?.slice()
                .sort((left, right) => Number(left.position ?? 0) - Number(right.position ?? 0))
                .map((media) => media.media_url)
                .filter((value): value is string => Boolean(value)) || []
            const productImages = variant.products?.product_media
                ?.slice()
                .sort((left, right) => Number(left.position ?? 0) - Number(right.position ?? 0))
                .map((media) => media.media_url)
                .filter((value): value is string => Boolean(value)) || []

            results.push({
                id: variant.id,
                title: `${variant.products?.title || 'Variant'}${variantLabel}${variant.sku ? ` (${variant.sku})` : ''}`,
                sku: variant.sku,
                price: variant.price || 0,
                cost_price: variant.cost_price || 0,
                product_images: variantImages.length > 0 ? variantImages : productImages,
            is_active: variant.is_active !== false,
            product_status: variant.products?.status || null,
            available_quantity: (variant.inventory_items || []).reduce((sum, item) => sum + Number(item.available_quantity || 0), 0),
        })
    })

    return results
}

export async function getProductById(id: string) {
    await requireActionPermission('manage_products')
    const supabase = await createClient()
    const { data: product, error } = await supabase
        .from('products')
        .select(`
            *,
            product_media (*),
            product_options (
                *,
                product_option_values (*)
            ),
            product_variants (
                *,
                inventory_items (*),
                variant_media (*),
                variant_option_values (
                    option_value_id,
                    product_option_values (
                        id,
                        value,
                        position,
                        option_id,
                        product_options (
                            name,
                            position
                        )
                    )
                )
            )
        `)
        .eq('id', id)
        .single()

    if (error) {
        console.error('Error fetching product:', error)
        return null
    }

    if (product.product_options) {
        product.product_options.sort((a: { position?: number | null }, b: { position?: number | null }) => (a.position || 0) - (b.position || 0))
    }
    if (product.product_media) {
        product.product_media.sort((a: { position?: number | null }, b: { position?: number | null }) => (a.position || 0) - (b.position || 0))
    }
    if (product.product_variants) {
        product.product_variants.sort(
            (
                a: { is_default?: boolean | null; variant_rank?: number | null; created_at?: string | null },
                b: { is_default?: boolean | null; variant_rank?: number | null; created_at?: string | null }
            ) => {
                const defaultDelta = Number(b.is_default ?? false) - Number(a.is_default ?? false)
                if (defaultDelta !== 0) {
                    return defaultDelta
                }

                const rankDelta = (a.variant_rank || 0) - (b.variant_rank || 0)
                if (rankDelta !== 0) {
                    return rankDelta
                }

                return (a.created_at || '').localeCompare(b.created_at || '')
            }
        )

        product.product_variants.forEach((variant: {
            variant_media?: Array<{ position?: number | null }>
            variant_option_values?: Array<{
                product_option_values?: {
                    position?: number | null
                    product_options?: { position?: number | null } | null
                } | null
            }>
        }) => {
            if (variant.variant_media) {
                variant.variant_media.sort((a, b) => (a.position || 0) - (b.position || 0))
            }

            if (variant.variant_option_values) {
                variant.variant_option_values.sort((left, right) => {
                    const leftOptionPosition = left.product_option_values?.product_options?.position || 0
                    const rightOptionPosition = right.product_option_values?.product_options?.position || 0

                    if (leftOptionPosition !== rightOptionPosition) {
                        return leftOptionPosition - rightOptionPosition
                    }

                    return (left.product_option_values?.position || 0) - (right.product_option_values?.position || 0)
                })
            }
        })
    }

    return product
}

export async function updateProduct(id: string, formData: FormData) {
    await requireActionPermission('manage_products')
    const supabase = await createClient()
    const submission = parseProductSubmission(formData, true)

    if ('error' in submission) {
        return { error: submission.error }
    }

    const { options, variants, parsed, product } = submission

    const updatedProduct = await saveProductRowWithOptionalColumnFallback(supabase, product, id)
    if ('error' in updatedProduct) {
        return { error: updatedProduct.error }
    }

    const productStatus = String(product.status || 'draft')

    if (options.length > 0) {
        try {
            await syncProductOptionsAndVariants(supabase, id, options, variants, productStatus)
        } catch (error: unknown) {
            console.error('Error updating product variants:', error)
            return { error: getErrorMessage(error, 'Unable to update product variants.') }
        }
    } else {
        await supabase.from('product_options').delete().eq('product_id', id)
        const { data: existingVariants } = await supabase
            .from('product_variants')
            .select('id, sku')
            .eq('product_id', id)
            .order('is_default', { ascending: false })
            .order('variant_rank', { ascending: true })
            .order('created_at', { ascending: true })
        const mainVariantId = existingVariants && existingVariants.length > 0 ? existingVariants[0].id : crypto.randomUUID()

        if (existingVariants && existingVariants.length > 1) {
            const idsToDelete = existingVariants.slice(1).map((ev) => ev.id)
            await supabase.from('product_variants').delete().in('id', idsToDelete)
        }

        await supabase
            .from('product_variants')
            .update({ is_default: false })
            .eq('product_id', id)
            .eq('is_default', true)

        const explicitSku = normalizeSku(parsed.sku) ?? existingVariants?.[0]?.sku ?? undefined
        const variantPayload = {
            id: mainVariantId,
            product_id: id,
            title: 'Default Variant',
            option_signature: null,
            sellable_status: getVariantSellableStatus(productStatus),
            is_default: true,
            variant_rank: 0,
            barcode: normalizeOptionalText(formData.get('barcode')),
            price: parsed.price,
            compare_at_price: parsed.compare_at_price || null,
            cost_price: parsed.cost_price || null,
            allow_preorder: formData.get('allow_preorder') === 'on',
            is_active: getVariantIsActive(productStatus),
        }

        try {
            const upsertedVariant = await saveVariantRecord(supabase, variantPayload, explicitSku, 'upsert')
            const locationId = await getDefaultLocationId(supabase)
            await syncVariantInventory(
                supabase,
                upsertedVariant.id,
                locationId,
                parsed.quantity,
                parsed.reorder_point,
                normalizeOptionalText(formData.get('bin_location'))
            )
        } catch (error: unknown) {
            console.error('Error updating default variant:', error)
            return { error: getErrorMessage(error, 'Unable to save default product variant.') }
        }
    }

    await syncProductMedia(supabase, id, formData.get('images'), true)

    revalidatePath('/admin/products')
    revalidatePath(`/admin/products/${id}`)
    await revalidateStorefront(['catalog'])
    redirect('/admin/products')
}
