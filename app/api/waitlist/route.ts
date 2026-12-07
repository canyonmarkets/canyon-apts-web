import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { CITIES } from '@/lib/cities';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, phone, email, desired_city, bedrooms, reason, lead_source } = body;

    if (!name?.trim() || !phone?.trim()) {
      return NextResponse.json({ error: 'Name and phone are required.' }, { status: 400 });
    }
    // Staff match openings by city + bedrooms, so an entry without both is useless.
    const beds = Number(bedrooms);
    if (!CITIES.some(c => c.slug === desired_city) || !(beds >= 1 && beds <= 4)) {
      return NextResponse.json({ error: 'Pick a city and number of bedrooms to join the waitlist.' }, { status: 400 });
    }

    const db = supabaseAdmin();

    // Upsert lead by email if provided, otherwise insert
    let leadId: string;
    if (email?.trim()) {
      const { data: existing } = await db
        .from('leads')
        .select('id')
        .eq('email', email.trim())
        .maybeSingle();

      if (existing) {
        leadId = existing.id;
      } else {
        const { data: lead, error } = await db
          .from('leads')
          .insert({ name: name.trim(), phone: phone.trim(), email: email.trim(), lead_source: lead_source ?? 'other' })
          .select()
          .single();
        if (error || !lead) return NextResponse.json({ error: 'Failed to save.' }, { status: 500 });
        leadId = lead.id;
      }
    } else {
      const { data: lead, error } = await db
        .from('leads')
        .insert({ name: name.trim(), phone: phone.trim(), email: email?.trim() ?? '', lead_source: lead_source ?? 'other' })
        .select()
        .single();
      if (error || !lead) return NextResponse.json({ error: 'Failed to save.' }, { status: 500 });
      leadId = lead.id;
    }

    await db.from('waitlist').insert({
      lead_id: leadId,
      desired_city,
      bedrooms: beds,
      reason: reason ?? null,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('waitlist error', err);
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 });
  }
}
