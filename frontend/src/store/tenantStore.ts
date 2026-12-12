import { create } from 'zustand';
import type { Tenant, User } from '../types';

export interface TenantState {
  currentTenant: Tenant | null;
  currentUser: User | null;
  setCurrentTenant: (tenant: Tenant | null) => void;
  setCurrentUser: (user: User | null) => void;
  clearTenantContext: () => void;
}

export const useTenantStore = create<TenantState>((set) => ({
  currentTenant: null,
  currentUser: null,
  setCurrentTenant: (tenant) => set({ currentTenant: tenant }),
  setCurrentUser: (user) => set({ currentUser: user }),
  clearTenantContext: () => set({ currentTenant: null, currentUser: null }),
}));
