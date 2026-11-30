import axios from 'axios';
import { useTenantStore } from '../store/tenantStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para inyectar automáticamente el Tenant-ID en las peticiones al backend en Rust
api.interceptors.request.use((config) => {
  const currentTenant = useTenantStore.getState().currentTenant;
  if (currentTenant) {
    config.headers['X-Tenant-ID'] = currentTenant.id;
  }
  return config;
});

export default api;
