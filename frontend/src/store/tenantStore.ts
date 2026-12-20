import { create } from 'zustand';
import type { Tenant, TenantMembership, User } from '../types';

export interface TenantState {
  currentTenant: Tenant | null;
  currentUser: User | null;
  tenants: TenantMembership[];
  setCurrentTenant: (tenant: Tenant | null) => void;
  setCurrentUser: (user: User | null) => void;
  setTenants: (tenants: TenantMembership[]) => void;
  clearTenantContext: () => void;
}

export const useTenantStore = create<TenantState>((set) => ({
  currentTenant: null,
  currentUser: null,
  tenants: [],
  setCurrentTenant: (tenant) => set({ currentTenant: tenant }),
  setCurrentUser: (user) => set({ currentUser: user }),
  setTenants: (tenants) => set({ tenants }),
  clearTenantContext: () => set({ currentTenant: null, currentUser: null, tenants: [] }),
}));
