// Netlify scheduled function (free plan): once a day, check Cloudinary usage (alerts admins when nearly
// full) and send any newsletter emails held back by the daily email limit.
export default async () => {
  const base = process.env.URL;
  if (!base || !process.env.CRON_SECRET) return new Response('not configured');
  const headers = { Authorization: `Bearer ${process.env.CRON_SECRET}` };
  const [storage, newsletter] = await Promise.all([
    fetch(`${base}/api/cron/storage-check`, { headers }).then((r) => r.status).catch(() => 0),
    fetch(`${base}/api/cron/newsletter`, { headers }).then((r) => r.status).catch(() => 0),
  ]);
  return new Response(`storage check: ${storage}; newsletter: ${newsletter}`);
};

export const config = { schedule: '@daily' };
