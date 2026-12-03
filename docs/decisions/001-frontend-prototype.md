# ADR 001: Prototipo Frontend en Memoria para Pool de Rentas RDLS 1

## Estado
Aceptado

## Contexto
Sur Desarrollos requiere validar el flujo operativo y financiero del Pool de Rentas RDLS 1 en Rincon de los Sauces antes de integrar persistencia en base de datos, autenticacion y facturacion electronica AFIP.

## Decision
* Construir un prototipo interactivo completo en Next.js 16 + TypeScript + Tailwind CSS v4 siguiendo la estetica TailAdmin Light Theme del blueprint de agencia.
* Centralizar el estado y las reglas de calculo de Criterio Percibido en `src/context/SurDataContext.tsx`, alimentado por datos iniciales realistas en `src/data/sur-mock.ts`.
* Mantener componentes UI reutilizables en `src/components/ui/` (`Card`, `DataTable`, `FilterBar`, `StatusBadge`, `ActionButton`) con bordes de 1px y sin dependencias pesadas de graficos externos.

## Consecuencias
* La aplicacion responde de forma instantanea ante cambios de mes, cobranzas, cargas desde administracion en Neuquen, ajustes de porcentajes y pagos a inversores.
* En una fase posterior, los metodos de `SurDataContext` podran conectarse a Supabase o API REST sin modificar la interfaz de las pantallas.
