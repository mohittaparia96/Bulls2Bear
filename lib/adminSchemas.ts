import 'server-only';
import { z } from 'zod';
import { ACCENTS } from './videoInput';

export const courseFields = z.object({
  title: z.string().trim().min(3).max(120),
  subtitle: z.string().trim().max(200).default(''),
  category: z.string().trim().min(2).max(40),
  level: z.string().trim().min(2).max(60),
  description: z.string().trim().max(3000).default(''),
  outcomes: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  price: z.number().int().min(0).max(1_000_000),
  mrp: z.number().int().min(0).max(1_000_000),
  accent: z.enum(ACCENTS).default('green'),
  icon: z.string().trim().min(1).max(8).default('◈'),
  instructor: z.string().trim().max(80).default('bulls2bear Faculty'),
  published: z.boolean().default(false),
});

export const shortFields = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(40),
  durationSec: z.number().int().min(1).max(180),
  emoji: z.string().trim().min(1).max(8).default('⚡'),
  accent: z.enum(ACCENTS).default('green'),
  courseSlug: z.string().trim().max(80).nullable().optional(),
  published: z.boolean().default(true),
});

const httpsUrl = z.string().trim().max(500).refine((v) => v === '' || /^https:\/\/[^\s"'<>]+$/.test(v), 'Image address must start with https://');

export const newsletterFields = z.object({
  title: z.string().trim().min(3, 'Give the newsletter a title (3+ characters).').max(150),
  summary: z.string().trim().max(300).default(''),
  body: z.string().trim().min(20, 'The newsletter needs some content (20+ characters).').max(50_000),
  coverUrl: httpsUrl.default(''),
});
