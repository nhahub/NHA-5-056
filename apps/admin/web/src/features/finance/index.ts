/**
 * src/features/finance/index.ts
 * ------------------------------------------------------------------
 * Public barrel export for finance feature.
 */

export * from './types'
// Note: api/endpoints exports its hooks via injectEndpoints on baseApi
// Use the hooks directly from '../api/endpoints' for raw access,
// or use the wrapper hooks from './hooks/useFinance' for enhanced functionality
export * from './hooks/useFinance'
export { financeApi } from './api/endpoints'
export * from './components/FinanceSummaryCards'
export * from './components/ProviderBalanceTable'
export * from './components/LedgerTable'
export * from './components/TopupTable'
export * from './components/CommissionCard'
export * from './components/ReconciliationView'
export * from './components/ReportCharts'
export * from './pages/FinanceDashboard'
export * from './pages/ProvidersBalancePage'
export * from './pages/LedgerPage'
export * from './pages/TopupsPage'
export * from './pages/CommissionPage'
export * from './pages/ReconciliationPage'
export * from './pages/ReportsPage'