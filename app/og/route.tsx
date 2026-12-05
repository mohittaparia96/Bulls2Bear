import { ImageResponse } from 'next/og';
import { Card } from '@/lib/ogCard';

export const revalidate = 86400;

/** Site-wide share image for WhatsApp, LinkedIn, X and Facebook previews (1200×630). */
export async function GET() {
  return new ImageResponse(<Card kicker="bulls2bear" title="Learn the market. Before you trade it." sub="Stock-market courses and 60-second lessons · Education only, no tips" />, { width: 1200, height: 630 });
}

