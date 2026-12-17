import { proxyFeed } from '../../feedProxy';

export const dynamic = 'force-dynamic';

export async function GET() {
  return proxyFeed('/api/feeds/monomarket/prices', 'json');
}
