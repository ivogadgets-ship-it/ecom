import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function getAuthClient(token: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    }
  );
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('productId');
    const featured = searchParams.get('featured') === 'true';

    const supabase = getAdminClient();

    if (featured) {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, title, body, created_at, products(title, slug)')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(6);

      if (error) {
        return NextResponse.json({ reviews: [] });
      }

      return NextResponse.json({ reviews: data || [] });
    }

    if (!productId || !UUID_REGEX.test(productId)) {
      return NextResponse.json({ reviews: [] });
    }

    const { data, error } = await supabase
      .from('reviews')
      .select('id, rating, title, body, created_at')
      .eq('product_id', productId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ reviews: data || [] });
  } catch (err) {
    console.error('Reviews GET error', err);
    return NextResponse.json({ error: 'Could not load reviews.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return NextResponse.json(
        { error: 'Please sign in to submit a review.' },
        { status: 401 }
      );
    }

    const authClient = getAuthClient(token);
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Please sign in to submit a review.' },
        { status: 401 }
      );
    }

    const payload = (await req.json()) as {
      productId?: string;
      rating?: number;
      title?: string;
      body?: string;
    };

    const productId = (payload.productId || '').trim();
    const rating = Math.round(Number(payload.rating || 0));
    const title = (payload.title || '').trim();
    const body = (payload.body || '').trim();

    if (!UUID_REGEX.test(productId)) {
      return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Please select a rating from 1 to 5 stars.' }, { status: 400 });
    }
    if (body.length < 5) {
      return NextResponse.json({ error: 'Please write at least a short review (5+ characters).' }, { status: 400 });
    }

    const supabase = getAdminClient();

    // Verify user purchased this product (paid or partially_paid COD order).
    const email = user.email?.trim().toLowerCase() || '';
    const { data: userOrders } = await supabase
      .from('orders')
      .select('id, financial_status, order_items(variant_id)')
      .or(email ? `user_id.eq.${user.id},guest_email.eq.${email}` : `user_id.eq.${user.id}`)
      .in('financial_status', ['paid', 'partially_paid']);

    const purchasedVariantIds = (userOrders || [])
      .flatMap((o) => (o.order_items as Array<{ variant_id?: string | null }> | null) || [])
      .map((item) => item.variant_id)
      .filter((id): id is string => Boolean(id));

    let hasPurchased = false;
    if (purchasedVariantIds.length > 0) {
      const { data: matchedVariant } = await supabase
        .from('product_variants')
        .select('id')
        .eq('product_id', productId)
        .in('id', purchasedVariantIds)
        .limit(1);

      hasPurchased = Boolean(matchedVariant && matchedVariant.length > 0);
    }

    if (!hasPurchased) {
      return NextResponse.json(
        { error: 'Only customers who have purchased this product can leave a review.' },
        { status: 403 }
      );
    }

    // Prevent duplicate review by the same user on the same product.
    const { data: existing } = await supabase
      .from('reviews')
      .select('id')
      .eq('product_id', productId)
      .eq('user_id', user.id)
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: 'You have already submitted a review for this product.' },
        { status: 409 }
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from('reviews')
      .insert({
        product_id: productId,
        user_id: user.id,
        rating,
        title: title || null,
        body,
        status: 'pending',
      })
      .select('id, status')
      .single();

    if (insertError) {
      throw insertError;
    }

    return NextResponse.json({
      success: true,
      review: inserted,
      message: 'Thank you! Your review has been submitted and will appear once approved.',
    });
  } catch (err) {
    console.error('Reviews POST error', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not submit review.' },
      { status: 500 }
    );
  }
}
