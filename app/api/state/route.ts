import { NextResponse } from 'next/server';
import { sanitizeImportedState } from '@/lib/sanitizeState';

export const dynamic = 'force-dynamic';

const STATE_KEY = 'neuro80:state';

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL ?? '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN ?? '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

export async function GET() {
  const config = getRedisConfig();
  if (!config) {
    return NextResponse.json({ configured: false, state: null });
  }

  try {
    const res = await fetch(`${config.url}/get/${STATE_KEY}`, {
      headers: { Authorization: `Bearer ${config.token}` },
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json(
        { configured: true, state: null, error: 'Failed to read remote state' },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { result: string | null };
    if (!payload.result) {
      return NextResponse.json({ configured: true, state: null });
    }

    const parsed = sanitizeImportedState(JSON.parse(payload.result));
    return NextResponse.json({ configured: true, state: parsed });
  } catch {
    return NextResponse.json(
      { configured: true, state: null, error: 'Failed to parse remote state' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const config = getRedisConfig();
  if (!config) {
    return NextResponse.json({ configured: false, ok: false });
  }

  try {
    const body = await request.json();
    const sanitized = sanitizeImportedState(body);
    if (!sanitized) {
      return NextResponse.json({ error: 'Invalid state payload' }, { status: 400 });
    }

    const nextState = {
      ...sanitized,
      updatedAt: sanitized.updatedAt ?? Date.now(),
    };

    const res = await fetch(config.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', STATE_KEY, JSON.stringify(nextState)]),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { configured: true, ok: false, error: 'Failed to write remote state' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      configured: true,
      ok: true,
      updatedAt: nextState.updatedAt,
    });
  } catch {
    return NextResponse.json(
      { configured: true, ok: false, error: 'Failed to save remote state' },
      { status: 500 }
    );
  }
}
