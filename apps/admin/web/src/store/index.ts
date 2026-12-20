/**
 * src/store/index.ts
 * ------------------------------------------------------------------
 * Redux store for the Tabibi Go Admin frontend.
 *
 * Authentication state intentionally stays in AuthContext (request-scoped, never persisted).
 * Redux holds SERVER STATE only, through the RTK Query instance in `baseApi`. Every feature injects
 * its endpoints into that instance, so there is exactly one cache, one middleware and one
 * reducerPath ('api').
 */

import { configureStore } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'

import { baseApi } from './baseApi'

export const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
})

// Enables refetchOnFocus / refetchOnReconnect for the queries that opt into them.
setupListeners(store.dispatch)

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
