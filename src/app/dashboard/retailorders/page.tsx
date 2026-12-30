import { redirect } from 'next/navigation';

export default async function RetailOrdersRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const params = new URLSearchParams();

  Object.entries(resolved).forEach(([key, value]) => {
    if (key === 'type') return;
    if (Array.isArray(value)) {
      value.forEach((v) => {
        if (v !== undefined) params.append(key, v);
      });
    } else if (value !== undefined) {
      params.set(key, value);
    }
  });

  params.set('type', 'retail');
  redirect(`/dashboard/orders?${params.toString()}`);
}
