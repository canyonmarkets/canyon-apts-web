import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/staff-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendEmail } from '@/lib/email/send';
import { waitlistBlastHTML } from '@/lib/email/templates';
import { CITIES } from '@/lib/cities';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
function photoUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/unit-photos/${path}`;
}

export async function POST(req: NextRequest) {
  const { error } = await requireStaff();
  if (error) return error;

  const { unit_id, note } = await req.json();
  if (!unit_id) return NextResponse.json({ error: 'unit_id required' }, { status: 400 });
  const personalNote = typeof note === 'string' && note.trim() ? note.trim() : undefined;

  const sb = supabaseAdmin();

  const { data: unit } = await sb
    .from('units')
    .select('*, unit_photos(*)')
    .eq('id', unit_id)
    .single();

  if (!unit) return NextResponse.json({ error: 'Unit not found' }, { status: 404 });

  // Everyone still waiting who hasn't been told about an opening yet.
  // City and bedrooms live on the waitlist row (the lead's own fields are a fallback).
  const { data: waiting } = await sb
    .from('waitlist')
    .select('*, leads(name, email, desired_city, bedrooms)')
    .is('notified_at', null);

  const cityLabel = CITIES.find(c => c.slug === unit.city)?.name ?? unit.city;
  const photos = (unit.unit_photos ?? [])
    .sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order)
    .map((p: { storage_path: string }) => photoUrl(p.storage_path));

  type Entry = { id: string; lead_id: string; reason: string | null; desired_city: string | null; bedrooms: number | null;
    leads: { name: string; email: string; desired_city?: string | null; bedrooms?: number | null } | null };
  const allEntries = ((waiting ?? []) as Entry[]).filter(e => {
    const city = e.desired_city ?? e.leads?.desired_city ?? null;
    const beds = e.bedrooms ?? e.leads?.bedrooms ?? null;
    if (city !== unit.city) return false;
    // Waiting on the city alone: any opening there counts. Otherwise the bedrooms must match too.
    if (e.reason === 'city_unavailable') return true;
    return beds == null || Number(beds) === Number(unit.bedrooms);
  });

  // Deduplicate by lead_id
  const seen = new Set<string>();
  const unique = allEntries.filter(e => {
    if (seen.has(e.lead_id)) return false;
    seen.add(e.lead_id);
    return true;
  });

  let sent = 0;
  const now = new Date().toISOString();

  for (const entry of unique) {
    const lead = entry.leads as { name: string; email: string };
    if (!lead?.email) continue;

    const { ok } = await sendEmail({
      to: lead.email,
      subject: `A ${unit.bedrooms}BR in ${cityLabel} just opened up — Canyon Apartments`,
      html: waitlistBlastHTML(lead, {
        bedrooms: unit.bedrooms,
        city: cityLabel,
        title: unit.title,
        weekly_price: unit.weekly_price,
        photoUrls: photos,
      }, personalNote),
    });

    if (ok) {
      await Promise.all([
        sb.from('waitlist').update({ notified_at: now }).eq('id', entry.id),
        sb.from('message_log').insert({
          lead_id: entry.lead_id, type: 'waitlist_blast', recipient: lead.email,
          meta: { unit_id, city: unit.city, bedrooms: unit.bedrooms },
        }),
      ]);
      sent++;
    }
  }

  return NextResponse.json({ sent, total: unique.length });
}
