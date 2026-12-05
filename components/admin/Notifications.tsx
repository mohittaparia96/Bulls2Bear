'use client';
import { useState } from 'react';

type Item = { id: string; level: string; title: string; body: string; at: string };

export default function Notifications({ items }: { items: Item[] }) {
  const [list, setList] = useState(items);
  async function dismiss(ids: string[]) {
    setList((l) => l.filter((x) => !ids.includes(x.id)));
    await fetch('/api/admin/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }).catch(() => {});
  }
  if (!list.length) return null;
  return (
    <div className="admin-notes">
      {list.map((n) => (
        <div key={n.id} className={`admin-note note-${n.level}`}>
          <div><b>{n.level === 'danger' ? '⛔' : n.level === 'warning' ? '⚠️' : 'ℹ️'} {n.title}</b><p>{n.body}</p><small>{new Date(n.at).toLocaleString('en-IN')}</small></div>
          <button className="btn btn-ghost btn-sm" onClick={() => dismiss([n.id])}>Dismiss</button>
        </div>
      ))}
      {list.length > 1 && <button className="btn btn-ghost btn-sm" onClick={() => dismiss(list.map((x) => x.id))}>Dismiss all</button>}
    </div>
  );
}
