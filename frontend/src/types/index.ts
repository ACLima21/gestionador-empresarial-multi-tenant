export type UserRole = 'admin' | 'manager' | 'operator';

export type TenantPlan = 'basic' | 'pro' | 'enterprise';

export type TenantStatus = 'active' | 'suspended';

export interface TenantBranding {
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
}

export interface TenantSettings {
  branding: TenantBranding;
  locale: string;
  currency: string;
  timezone: string;
}

export interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  plan: TenantPlan | string;
  status: TenantStatus | string;
  settings?: TenantSettings;
}

export interface TenantSummary {
  id: string;
  name: string;
  subdomain: string;
  role: UserRole | string;
}

export interface TenantMembership extends TenantSummary {
  current: boolean;
}

export interface PublicBranding {
  name: string;
  subdomain: string;
  settings: TenantSettings;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  tenantId: string;
}

export interface ApiResponse<T> {
  status: 'success';
  data: T;
  message: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  status: 'error';
  data: FieldError[] | TenantSummary[] | null;
  message: string;
  code: number;
}

export interface LoginPayload {
  email: string;
  password: string;
  tenantId?: string;
}

export interface RegisterPayload {
  companyName: string;
  subdomain: string;
  fullName: string;
  email: string;
  password: string;
}

export interface AuthResponseData {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: User;
  tenant: Tenant;
}

export interface HealthStatus {
  service: string;
  database: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
}

export interface AccountBranch {
  id: string;
  name: string;
  city: string;
  phone: string;
  isMain: boolean;
}
