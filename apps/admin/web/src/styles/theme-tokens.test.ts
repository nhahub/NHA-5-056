/**
 * src/styles/theme-tokens.test.ts
 * ------------------------------------------------------------------
 * Guards theme parity for the design system.
 *
 * The light theme lives on `:root` and the dark theme on `.dark` (colors.css).
 * Any token defined for one theme but not the other silently leaks the other
 * theme's value — e.g. a light-theme text colour on a dark-theme surface, which
 * fails WCAG AA. This test makes that class of regression impossible to merge.
 */

import { describe, expect, it } from 'vitest'

import colorsCss from '@/styles/colors.css?raw'

/** Names of the custom properties declared inside the first block for `selector`. */
function tokenNames(selector: string): Set<string> {
  const start = colorsCss.indexOf(selector)
  if (start === -1) throw new Error(`Selector "${selector}" was not found in colors.css`)

  const open = colorsCss.indexOf('{', start)
  const close = colorsCss.indexOf('}', open)
  const block = colorsCss.slice(open, close)

  return new Set([...block.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]))
}

describe('color tokens', () => {
  const light = tokenNames(':root {')
  const dark = tokenNames('.dark {')

  it('declares the same semantic tokens in the light and dark themes', () => {
    const onlyLight = [...light].filter((token) => !dark.has(token))
    const onlyDark = [...dark].filter((token) => !light.has(token))

    expect({ onlyLight, onlyDark }).toEqual({ onlyLight: [], onlyDark: [] })
  })

  it('defines the status tokens in both themes', () => {
    const statusTokens = ['--success', '--success-foreground', '--warning', '--warning-foreground']

    for (const token of statusTokens) {
      expect(light.has(token)).toBe(true)
      expect(dark.has(token)).toBe(true)
    }
  })
})
