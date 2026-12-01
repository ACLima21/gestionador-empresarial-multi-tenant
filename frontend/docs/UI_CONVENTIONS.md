# Convenciones Visuales y Estructura UI — Frontend

## 1. Arquitectura de Componentes (`src/components/`)
Alineado con la estructura base del proyecto (`layouts/`, `pages/`, `store/`):
- **`components/ui/`**: Componentes atómicos sin lógica de negocio (`Button`, `Input`, `Badge`, `Modal`).
- **`components/feedback/`**: Indicadores visuales de estado (`EmptyState`, `Skeleton`, `Toast`).
- **`components/shared/`**: Componentes reutilizables transversales (`ResponsiveContainer`, `DataTable`, `TenantSwitcher`).

## 2. Diseño Responsive (Mobile-First)
- Toda interfaz se diseña primero para móvil (`360px+`) y escala con breakpoints estándar de Tailwind (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).
- Las vistas principales deben envolverse en `ResponsiveContainer` para mantener márgenes consistentes.
- Las tablas de datos deben ir dentro de `overflow-x-auto`.

## 3. Estándares de Estilo y Soporte Multitenant
- **Tokens obligatorios:** No usar colores hexadecimales directos (`#hex`) en componentes; usar las variables de `src/styles/tokens.css` para permitir temas dinámicos por empresa (*tenant*).
- **Íconos:** Usar exclusivamente `lucide-react`.
- **Nomenclatura:** `PascalCase.tsx` para componentes y `kebab-case.css` para hojas de estilo.
- **Tipado:** Prohibido usar `any`; definir `interface` para todas las `props`.