import { QueryClient } from '@tanstack/react-query';
import { queryDefaults } from './policy.mjs';

export function makeQueryClient() {
  return new QueryClient({ defaultOptions: queryDefaults });
}
