import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { catalog } from '../data/catalog';
import { shorts } from '../data/shorts';

const prisma = new PrismaClient();

async function main() {
  // Starter catalogue: only written into an EMPTY database. After that, courses, videos and prices are
  // managed from the admin video manager, and deploys must never overwrite or re-create them.
  const seedCatalog = (await prisma.course.count()) === 0;
  const seedShorts = (await prisma.short.count()) === 0;
  for (const [i, c] of (seedCatalog ? catalog : []).entries()) {
    const data = {
      title: c.title, subtitle: c.subtitle, category: c.category, level: c.level, description: c.description,
      outcomes: JSON.stringify(c.outcomes), pricePaise: c.price * 100, mrpPaise: c.mrp * 100,
      accent: c.accent, icon: c.icon, sortOrder: i,
    };
    const course = await prisma.course.upsert({ where: { slug: c.slug }, update: {}, create: { slug: c.slug, ...data } });
    for (const [j, ch] of c.chapters.entries()) {
      const chData = {
        title: ch.title, summary: ch.summary, durationSec: ch.min * 60, sortOrder: j, isFree: !!ch.free,
        videoId: `${c.slug}--${ch.slug}.mp4`,
      };
      await prisma.chapter.upsert({
        where: { courseId_slug: { courseId: course.id, slug: ch.slug } },
        update: {},
        create: { courseId: course.id, slug: ch.slug, ...chData },
      });
    }
  }

  for (const [i, s] of (seedShorts ? shorts : []).entries()) {
    const data = {
      title: s.title, category: s.category, durationSec: s.sec, emoji: s.emoji, accent: s.accent,
      courseSlug: s.course ?? null, videoId: `short--${s.slug}.mp4`, sortOrder: i,
    };
    await prisma.short.upsert({ where: { slug: s.slug }, update: {}, create: { slug: s.slug, ...data } });
  }

  // Admin account. On a deployed site the well-known default password is never allowed:
  // set ADMIN_PASSWORD in the hosting environment, otherwise a random (unusable) one is used.
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@bulls2bear.com').toLowerCase();
  const DEFAULT_ADMIN_PASSWORD = 'ChangeMe@12345';
  const deployed = !!process.env.VERCEL || !!process.env.NETLIFY || process.env.NODE_ENV === 'production';
  const envPassword = process.env.ADMIN_PASSWORD;
  const adminPassword = envPassword || (deployed ? randomBytes(24).toString('base64url') : DEFAULT_ADMIN_PASSWORD);
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  const rotate = !!existingAdmin && (
    (!!envPassword && !(await bcrypt.compare(envPassword, existingAdmin.passwordHash))) ||
    (deployed && await bcrypt.compare(DEFAULT_ADMIN_PASSWORD, existingAdmin.passwordHash))
  );
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN', ...(rotate ? { passwordHash: await bcrypt.hash(adminPassword, 12) } : {}) },
    create: { email: adminEmail, name: 'bulls2bear Admin', role: 'ADMIN', passwordHash: await bcrypt.hash(adminPassword, 12) },
  });
  if (rotate) {
    // Sign the admin out everywhere after a password change.
    await prisma.session.deleteMany({ where: { userId: existingAdmin!.id } });
  }
  if (deployed && !envPassword) console.warn('⚠ ADMIN_PASSWORD is not set: the admin account has a random password. Set ADMIN_PASSWORD and redeploy to log in as admin.');

  // Team accounts (super admin, admins, content manager). TEAM_ACCOUNTS is a JSON array set in the hosting
  // environment: [{"email","name","role","hash"}] where hash is a bcrypt hash, never a plain password.
  // Accounts are only CREATED here; once they exist, emails, roles and passwords are managed from the control board.
  // TEAM_ACCOUNTS_B64 (base64 of the same JSON) avoids '$' in bcrypt hashes being mangled by .env importers.
  const teamRaw = process.env.TEAM_ACCOUNTS_B64 ? Buffer.from(process.env.TEAM_ACCOUNTS_B64, 'base64').toString('utf8') : process.env.TEAM_ACCOUNTS;
  if (teamRaw) {
    let team: { email: string; name: string; role: string; hash: string }[] = [];
    try { team = JSON.parse(teamRaw); } catch { console.warn('⚠ TEAM_ACCOUNTS is not valid JSON; skipped.'); }
    const roles = ['SUPER_ADMIN', 'ADMIN', 'CONTENT'];
    for (const m of team) {
      if (!m?.email || !roles.includes(m.role) || !/^\$2[aby]\$\d\d\$/.test(m.hash ?? '')) { console.warn(`⚠ TEAM_ACCOUNTS entry skipped: ${m?.email}`); continue; }
      const email = m.email.trim().toLowerCase();
      const exists = await prisma.user.findUnique({ where: { email } });
      if (!exists) {
        await prisma.user.create({ data: { email, name: m.name || email, role: m.role, passwordHash: m.hash, mustChangePassword: true } });
        console.log(`Created team account ${email} (${m.role})`);
      }
    }
  }

  // Demo student who already owns one course, so founders can see the "purchased" experience instantly.
  // Its password is public (README, login page), so it only exists on local/dev databases.
  const DEMO_EMAIL = 'demo@bulls2bear.com';
  if (deployed) {
    const removed = await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
    if (removed.count) console.log('Removed the public demo student account from this deployed database.');
  } else {
    const demo = await prisma.user.upsert({
      where: { email: DEMO_EMAIL },
      update: {},
      create: { email: DEMO_EMAIL, name: 'Demo Student', passwordHash: await bcrypt.hash('Demo@12345', 12) },
    });
    const ta = await prisma.course.findUniqueOrThrow({ where: { slug: 'technical-analysis-essentials' } });
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: demo.id, courseId: ta.id } },
      update: {},
      create: { userId: demo.id, courseId: ta.id, source: 'ADMIN_GRANT' },
    });
  }

  console.log(`Catalogue ${seedCatalog ? 'seeded' : 'kept as managed in admin'}, shorts ${seedShorts ? 'seeded' : 'kept'}. Admin: ${adminEmail} | Demo student: ${deployed ? 'none (deployed)' : DEMO_EMAIL}`);
}

main().finally(() => prisma.$disconnect());
