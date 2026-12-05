// Turns the simple newsletter text format into safe HTML. Used for the website, the emails and the
// editor preview, so it is safe to import from client and server code.
//
//   ## Heading           ### Smaller heading
//   **bold**  *italic*   [link text](https://...)
//   - bullet             1. numbered
//   > quote              ---  (divider)
//   ![image description](https://res.cloudinary.com/...)   on its own line
//
// Everything is escaped first, so nothing typed into a newsletter can run as code on the site or in email.

export type FormatMode = 'site' | 'email';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const EMAIL = {
  h2: 'margin:28px 0 10px;font-size:21px;line-height:1.3;color:#ffffff',
  h3: 'margin:22px 0 8px;font-size:17px;line-height:1.35;color:#ffffff',
  p: 'margin:0 0 14px;font-size:15px;line-height:1.65;color:#d1d5db',
  li: 'margin:0 0 6px;font-size:15px;line-height:1.6;color:#d1d5db',
  list: 'margin:0 0 14px;padding-left:22px',
  quote: 'margin:0 0 14px;padding:10px 16px;border-left:3px solid #2fd897;color:#e5e7eb;font-style:italic',
  hr: 'border:none;border-top:1px solid #1f2937;margin:24px 0',
  img: 'display:block;max-width:100%;height:auto;border-radius:12px;margin:6px 0 16px',
  a: 'color:#2fd897',
};

function inline(text: string, mode: FormatMode) {
  let s = esc(text);
  // Links: only web and email addresses.
  s = s.replace(/\[([^\]\n]{1,200})\]\(((?:https?:\/\/|mailto:)[^\s)]{1,500})\)/g, (_m, label: string, url: string) =>
    `<a href="${url}"${mode === 'email' ? ` style="${EMAIL.a}"` : ''} target="_blank" rel="noopener noreferrer">${label}</a>`);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
  return s;
}

const imageLine = /^!\[([^\]\n]{0,200})\]\((https:\/\/[^\s)]{1,500})\)$/;

/** Newsletter text → HTML. */
export function renderNewsletter(src: string, mode: FormatMode = 'site'): string {
  const st = (k: keyof typeof EMAIL) => (mode === 'email' ? ` style="${EMAIL[k]}"` : '');
  const blocks = src.replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  const out: string[] = [];
  for (const raw of blocks) {
    const block = raw.trim();
    if (!block) continue;
    const lines = block.split('\n').map((l) => l.trim());
    if (/^-{3,}$/.test(block)) { out.push(`<hr${st('hr')} />`); continue; }
    if (lines.length === 1 && lines[0].startsWith('### ')) { out.push(`<h3${st('h3')}>${inline(lines[0].slice(4), mode)}</h3>`); continue; }
    if (lines.length === 1 && lines[0].startsWith('## ')) { out.push(`<h2${st('h2')}>${inline(lines[0].slice(3), mode)}</h2>`); continue; }
    if (lines.every((l) => imageLine.test(l))) {
      for (const l of lines) {
        const m = l.match(imageLine)!;
        out.push(`<img src="${esc(m[2])}" alt="${esc(m[1])}"${st('img')} loading="lazy" />`);
      }
      continue;
    }
    if (lines.every((l) => /^[-*•]\s+/.test(l))) {
      out.push(`<ul${st('list')}>${lines.map((l) => `<li${st('li')}>${inline(l.replace(/^[-*•]\s+/, ''), mode)}</li>`).join('')}</ul>`);
      continue;
    }
    if (lines.every((l) => /^\d+[.)]\s+/.test(l))) {
      out.push(`<ol${st('list')}>${lines.map((l) => `<li${st('li')}>${inline(l.replace(/^\d+[.)]\s+/, ''), mode)}</li>`).join('')}</ol>`);
      continue;
    }
    if (lines.every((l) => l.startsWith('>'))) {
      out.push(`<blockquote${st('quote')}>${lines.map((l) => inline(l.replace(/^>\s?/, ''), mode)).join('<br />')}</blockquote>`);
      continue;
    }
    // A heading line followed by text in the same block.
    if (/^#{2,3} /.test(lines[0]) && lines.length > 1) {
      const h3 = lines[0].startsWith('### ');
      out.push(h3 ? `<h3${st('h3')}>${inline(lines[0].slice(4), mode)}</h3>` : `<h2${st('h2')}>${inline(lines[0].slice(3), mode)}</h2>`);
      out.push(`<p${st('p')}>${lines.slice(1).map((l) => inline(l, mode)).join('<br />')}</p>`);
      continue;
    }
    out.push(`<p${st('p')}>${lines.map((l) => inline(l, mode)).join('<br />')}</p>`);
  }
  return out.join('\n');
}

/** Plain-text version for email clients that do not show HTML, and for search snippets. */
export function plainNewsletter(src: string): string {
  return src
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^#{2,3}\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const readMinutes = (src: string) => Math.max(1, Math.round(plainNewsletter(src).split(/\s+/).length / 200));
