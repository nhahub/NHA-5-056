/**
 * src/store/hooks.ts
 * ------------------------------------------------------------------
 * Pre-typed Redux hooks. Components must use these instead of the raw `useSelector`/`useDispatch`
 * so the RootState/AppDispatch types are always correct.
 */

import { useDispatch, useSelector } from 'react-redux'

import type { AppDispatch, RootState } from './index'

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
