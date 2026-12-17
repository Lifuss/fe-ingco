import { NextResponse } from 'next/server';

const BACKEND_URL = (process.env.NEXT_PUBLIC_API || 'http://localhost:8080').replace(/\/$/, '');

/**
 * Shared proxy helper for marketplace feeds.
 * Aligns ISR revalidation and Cache-Control TTLs per feed type:
 * - JSON price feeds: 300s (5m)
 * - Monomarket XML catalog feed: 1800s (30m)
 * - Prom.ua XML catalog feed: 10800s (3h)
 */
export async function proxyFeed(backendPath: string, contentType: 'xml' | 'json') {
  const revalidateSeconds =
    contentType === 'json' ? 300 : backendPath.includes('monomarket') ? 1800 : 10800;
  const swrSeconds = contentType === 'json' ? 60 : backendPath.includes('monomarket') ? 300 : 1800;

  try {
    // Bypass Next.js Data Cache to avoid stale double-caching on top of backend + Vercel Edge CDN cache
    const res = await fetch(`${BACKEND_URL}${backendPath}`, {
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`Backend returned status ${res.status}`);
    }

    const isXml = contentType === 'xml';
    const body = isXml ? await res.text() : JSON.stringify(await res.json());

    return new NextResponse(body, {
      headers: {
        'Content-Type': isXml
          ? 'application/xml; charset=utf-8'
          : 'application/json; charset=utf-8',
        'Cache-Control': `public, s-maxage=${revalidateSeconds}, stale-while-revalidate=${swrSeconds}`,
      },
    });
  } catch (error) {
    console.error(`Failed to fetch feed from ${backendPath}:`, error);
    return new NextResponse('Failed to generate feed', { status: 500 });
  }
}
