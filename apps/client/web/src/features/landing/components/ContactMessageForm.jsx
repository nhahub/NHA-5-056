'use client';
import { useState } from 'react';
import { Mail } from 'lucide-react';

export function ContactMessageForm({ copy, email }) {
  const input = 'min-h-12 w-full rounded-xl border border-[var(--border-input)] bg-surface px-4 py-3 text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
  const [errors, setErrors] = useState({});

  function fieldError(field) {
    if (field.name === 'email' && field.value && field.validity.typeMismatch) return copy.invalidEmail;
    if (field.validity.tooLong) return copy.tooLong;
    return copy.requiredError;
  }

  function updateError(event) {
    const field = event.currentTarget;
    setErrors((current) => {
      if (!current[field.name]) return current;
      const next = { ...current };
      if (field.checkValidity() && field.value.trim()) delete next[field.name];
      else next[field.name] = fieldError(field);
      return next;
    });
  }

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Array.from(form.querySelectorAll('input[required], textarea[required]'));
    const nextErrors = {};
    let firstInvalid;

    fields.forEach((field) => {
      if (!field.checkValidity() || !field.value.trim()) {
        nextErrors[field.name] = fieldError(field);
        firstInvalid ||= field;
      }
    });

    setErrors(nextErrors);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const data = new FormData(form);
    const subject = `${copy.title} — ${String(data.get('name')).trim()}`;
    const body = `${copy.name}: ${String(data.get('name')).trim()}\n${copy.email}: ${String(data.get('email')).trim()}\n\n${String(data.get('message')).trim()}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function fieldLabel(label) {
    return <>{label}<span className="ms-2 text-xs font-normal text-content-secondary">({copy.required})</span></>;
  }

  return <form noValidate onSubmit={submit} className="grid gap-5 rounded-[28px] border border-line bg-primary-soft p-6 sm:p-9" aria-describedby="contact-form-note">
    <h2 id="contact-form-heading" className="text-2xl font-semibold">{copy.title}</h2>
    <label htmlFor="contact-name" className="grid gap-2 text-sm font-semibold">
      {fieldLabel(copy.name)}
      <input id="contact-name" name="name" type="text" required aria-required="true" aria-invalid={Boolean(errors.name)} aria-describedby={`contact-form-note${errors.name ? ' contact-name-error' : ''}`} autoComplete="name" maxLength={100} onChange={updateError} className={input}/>
      {errors.name ? <span id="contact-name-error" role="alert" className="text-sm font-normal text-status-error">{errors.name}</span> : null}
    </label>
    <label htmlFor="contact-email" className="grid gap-2 text-sm font-semibold">
      {fieldLabel(copy.email)}
      <input id="contact-email" name="email" type="email" required aria-required="true" aria-invalid={Boolean(errors.email)} aria-describedby={`contact-form-note${errors.email ? ' contact-email-error' : ''}`} autoComplete="email" maxLength={254} onChange={updateError} className={input}/>
      {errors.email ? <span id="contact-email-error" role="alert" className="text-sm font-normal text-status-error">{errors.email}</span> : null}
    </label>
    <label htmlFor="contact-message" className="grid gap-2 text-sm font-semibold">
      {fieldLabel(copy.message)}
      <textarea id="contact-message" name="message" required aria-required="true" aria-invalid={Boolean(errors.message)} aria-describedby={`contact-form-note${errors.message ? ' contact-message-error' : ''}`} rows={5} maxLength={1500} onChange={updateError} className={`${input} resize-y`}/>
      {errors.message ? <span id="contact-message-error" role="alert" className="text-sm font-normal text-status-error">{errors.message}</span> : null}
    </label>
    <p id="contact-form-note" className="text-sm leading-relaxed text-content-secondary">{copy.notice}</p>
    <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-primary px-6 font-semibold text-on-primary transition-colors hover:bg-[var(--primary-hover)]"><Mail size={18} aria-hidden="true"/>{copy.send}</button>
  </form>;
}
