/**
 * src/test/setup.ts
 * ------------------------------------------------------------------
 * Global test setup: registers the jest-dom matchers with Vitest and makes sure
 * the rendered DOM is torn down between tests.
 */

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})
