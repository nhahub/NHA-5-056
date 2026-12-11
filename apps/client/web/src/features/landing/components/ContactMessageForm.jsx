'use client';
import { Mail } from 'lucide-react';

export function ContactMessageForm({ copy, email }) {
  const input = 'min-h-12 w-full rounded-xl border border-[var(--border-input)] bg-surface px-4 py-3 text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = `Tabibi Go — ${String(data.get('name')).trim()}`;
    const body = `${copy.name}: ${data.get('name')}\n${copy.reply}: ${data.get('email')}\n\n${data.get('message')}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  return <form onSubmit={submit} className="grid gap-5 rounded-[28px] border border-line bg-primary-soft p-6 sm:p-9" aria-describedby="contact-form-note">
    <label className="grid gap-2 text-sm font-semibold">{copy.name}<input name="name" required autoComplete="name" maxLength={100} className={input}/></label>
    <label className="grid gap-2 text-sm font-semibold">{copy.reply}<input name="email" type="email" required autoComplete="email" maxLength={254} className={input}/></label>
    <label className="grid gap-2 text-sm font-semibold">{copy.message}<textarea name="message" required rows={5} maxLength={1500} className={`${input} resize-y`}/></label>
    <p id="contact-form-note" className="text-sm leading-relaxed text-content-secondary">{copy.notice}</p>
    <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-primary px-6 font-semibold text-on-primary transition-colors hover:bg-[var(--primary-hover)]"><Mail size={18} aria-hidden="true"/>{copy.send}</button>
  </form>;
}
