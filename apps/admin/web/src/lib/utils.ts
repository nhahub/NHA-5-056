/**
 * src/lib/utils.ts
 * ------------------------------------------------------------------
 * Utility functions for the Tabibi Go Admin Frontend.
 */

import { clsx, type ClassValue } from 'clsx'

/**
 * Merge class names utility function.
 * Combines clsx for conditional class handling.
 */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs)
}
