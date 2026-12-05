// Netlify scheduled function (free plan): once a day, ask the site to check Cloudinary usage and alert admins.
export default async () => {
  const base = process.env.URL;
  if (!base || !process.env.CRON_SECRET) return new Response('not configured');
  const r = await fetch(`${base}/api/cron/storage-check`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  return new Response(`storage check: ${r.status}`);
};

export const config = { schedule: '@daily' };
