import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireStaff } from '@/lib/staff-auth';
import { HOWTO_KNOWLEDGE } from '@/lib/howto/knowledge';
import { DEMOS } from '@/lib/howto/catalog';

// The How-To page's "ask a question" box. Staff only. Answers come from the
// guide in lib/howto/knowledge.ts and nothing else. Needs ANTHROPIC_API_KEY
// (.env.local here, and the Netlify env vars for the live site).

const SYSTEM = `You answer how-to questions from the staff of Canyon Apartments about their staff app. The people asking are not technical and are usually on a phone.

Answer only from the guide below. Name the exact tabs and buttons the guide names. If the guide does not cover the question, say so plainly in "answer", leave "steps" empty, and point them to the Written guide or to Jeff. Never make up a screen, a button or a setting.

Write the way a patient coworker would say it: plain words, short sentences, no jargon. "answer" is one or two sentences that settle the question. "steps" are the taps in order, one action each, without numbers in front. "demos" lists the slug of up to three guide entries that show this task, most useful first, or none.

<guide>
${HOWTO_KNOWLEDGE}
</guide>`;

const FORMAT = {
  type: 'json_schema' as const,
  schema: {
    type: 'object',
    properties: {
      answer: { type: 'string' },
      steps: { type: 'array', items: { type: 'string' } },
      demos: { type: 'array', items: { type: 'string' } },
    },
    required: ['answer', 'steps', 'demos'],
    additionalProperties: false,
  },
};

export async function POST(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;

  const body = await req.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 500) : '';
  if (question.length < 3) return NextResponse.json({ error: 'Type a question first.' }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'Answers are not switched on yet. The Anthropic key is missing.' }, { status: 503 });
  }

  try {
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: FORMAT },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: question }],
    });

    if (res.stop_reason === 'refusal') {
      return NextResponse.json({ error: 'I can only answer questions about the staff app.' }, { status: 422 });
    }

    const text = res.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
    let parsed: { answer?: unknown; steps?: unknown; demos?: unknown };
    try { parsed = JSON.parse(text); } catch { parsed = { answer: text }; }

    const known = new Set(DEMOS.map(d => d.slug));
    return NextResponse.json({
      answer: typeof parsed.answer === 'string' ? parsed.answer : '',
      steps: Array.isArray(parsed.steps) ? parsed.steps.filter((s): s is string => typeof s === 'string') : [],
      demos: Array.isArray(parsed.demos) ? parsed.demos.filter((s): s is string => typeof s === 'string' && known.has(s)).slice(0, 3) : [],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('howto ask: Anthropic key rejected');
      return NextResponse.json({ error: 'The Anthropic key was rejected. Check it in the site settings.' }, { status: 502 });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: 'Too many questions at once. Try again in a minute.' }, { status: 429 });
    }
    if (err instanceof Anthropic.APIError) {
      console.error('howto ask: API error', err.status, err.message);
      return NextResponse.json({ error: 'Could not get an answer just now. Try again.' }, { status: 502 });
    }
    console.error('howto ask error', err);
    return NextResponse.json({ error: 'Could not get an answer just now. Try again.' }, { status: 500 });
  }
}
