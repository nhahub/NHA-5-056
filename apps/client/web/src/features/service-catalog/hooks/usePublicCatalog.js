'use client';

import { useQuery } from '@tanstack/react-query';
import { catalogApi } from '../services/catalog-api';

export const catalogKeys = {
  all: ['public-catalog'],
  categories: () => ['public-catalog', 'categories'],
  services: (filters = {}) => ['public-catalog', 'services', filters],
  service: (idOrCode) => ['public-catalog', 'service', idOrCode],
  serviceProviders: (idOrCode, filters = {}) => ['public-catalog', 'service-providers', idOrCode, filters],
  providerSearch: (filters = {}) => ['public-catalog', 'provider-search', filters],
  providerReviews: (id, filters = {}) => ['public-catalog', 'provider-reviews', id, filters],
};

export function usePublicCategories() {
  return useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: ({signal}) => catalogApi.listCategories({signal}),
    staleTime: 15_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}

export function usePublicServices(filters = {}) {
  return useQuery({
    queryKey: catalogKeys.services(filters),
    queryFn: ({signal}) => catalogApi.listServices(filters, {signal}),
    staleTime: 15_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}

export function usePublicService(idOrCode) {
  return useQuery({
    queryKey: catalogKeys.service(idOrCode),
    queryFn: ({signal}) => catalogApi.getService(idOrCode, {signal}),
    enabled: Boolean(idOrCode),
    staleTime: 15_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}

export function useServiceApprovedProviders(idOrCode, filters = {}) {
  return useQuery({
    queryKey: catalogKeys.serviceProviders(idOrCode, filters),
    queryFn: ({signal}) => catalogApi.listServiceProviders(idOrCode, filters, {signal}),
    enabled: Boolean(idOrCode),
    staleTime: 15_000,
  });
}

/** Search all approved providers across the platform (not restricted to one service). */
export function useProviderSearch(filters = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: catalogKeys.providerSearch(filters),
    queryFn: ({signal}) => catalogApi.searchProviders(filters, {signal}),
    enabled,
    staleTime: 15_000,
  });
}

/** Paginated public reviews for one provider. */
export function useProviderReviews(providerId, filters = {}) {
  return useQuery({
    queryKey: catalogKeys.providerReviews(providerId, filters),
    queryFn: ({signal}) => catalogApi.getProviderReviews(providerId, filters, {signal}),
    enabled: Boolean(providerId),
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
  });
}
