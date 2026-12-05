import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setAdminLocale, useAdminLocale } from './i18n'

afterEach(() => setAdminLocale('en'))
describe('Admin shared locale store', () => {
  it('updates all mounted consumers, document direction and stored preference', () => {
    setAdminLocale('en')
    const a=renderHook(()=>useAdminLocale()), b=renderHook(()=>useAdminLocale())
    act(()=>a.result.current.setLocale('ar'))
    expect(b.result.current.locale).toBe('ar')
    expect(b.result.current.text('Dashboard')).toBe('لوحة التحكم')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(localStorage.getItem('tabibi_admin_locale')).toBe('ar')
    act(()=>b.result.current.toggleLocale())
    expect(a.result.current.locale).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })
})
