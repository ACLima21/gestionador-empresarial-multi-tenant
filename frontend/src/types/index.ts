export interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  plan: 'basic' | 'pro' | 'enterprise';
  status: 'active' | 'suspended';
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'manager' | 'operator';
  tenantId: string;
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
