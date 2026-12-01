import { create } from 'zustand';
import type { Tenant, User } from '../types';

interface TenantState {
  currentTenant: Tenant | null;
  currentUser: User | null;
  setCurrentTenant: (tenant: Tenant) => void;
  setCurrentUser: (user: User | null) => void;
}

export const useTenantStore = create<TenantState>((set) => ({
  currentTenant: {
    id: 't-corp-01',
    name: 'Corporación Andina S.A.',
    subdomain: 'andina',
    plan: 'enterprise',
    status: 'active',
  },
  currentUser: {
    id: 'u-001',
    email: 'admin@andina.com',
    fullName: 'Héctor Robles',
    role: 'admin',
    tenantId: 't-corp-01',
  },
  setCurrentTenant: (tenant) => set({ currentTenant: tenant }),
  setCurrentUser: (user) => set({ currentUser: user }),
}));
