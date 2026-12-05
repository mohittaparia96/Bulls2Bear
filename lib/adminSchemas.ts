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
