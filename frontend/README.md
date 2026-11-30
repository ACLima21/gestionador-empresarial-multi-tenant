# Frontend — Sistema de Gestión Empresarial Multi-Tenant

**Módulo:** Frontend 1 — Robles (Sprint 1)  
**Tecnologías:** React 19 + TypeScript + Vite + Tailwind CSS + React Router v7 + Zustand + Lucide Icons.

---

## 🚀 Cómo ejecutar el proyecto localmente

1. **Instalar dependencias:**
   ```bash
   cd frontend
   npm install
   ```

2. **Ejecutar en modo desarrollo:**
   ```bash
   npm run dev
   ```
   Abrir en el navegador: [http://localhost:5173](http://localhost:5173)

3. **Construir para producción:**
   ```bash
   npm run build
   ```

---

## 📁 Estructura del Proyecto

```text
src/
├── components/      # Componentes UI (Base para Paredes - Frontend 2)
├── layouts/         # Layout principal con Sidebar y Tenant indicator
├── pages/           # Vistas principales del sistema multi-tenant:
│   ├── auth/        # Login con selector de subdominio/tenant
│   ├── dashboard/   # Resumen general y métricas de la empresa
│   ├── products/    # Catálogo de productos por tenant
│   ├── accounts/    # Sedes y cuentas de la empresa
│   ├── settings/    # Configuración de aislamiento y headers
│   └── error/       # Página 404
├── routes/          # Definición de rutas con react-router-dom
├── services/        # Cliente Axios con inyección automática de X-Tenant-ID
├── store/           # Estado global con Zustand (Tenant y Usuario activo)
└── types/           # Interfaces TypeScript para tipado estricto
```
