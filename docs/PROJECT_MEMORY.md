# Sur Desarrollos | Pool de Rentas RDLS 1 — Memoria del Proyecto

## Vision General
Prototipo ejecutivo interactivo para la administracion del Pool de Rentas del edificio **RDLS 1** (Rincon de los Sauces, Neuquen), operado por **Sur Desarrollos**. Permite centralizar la facturacion corporativa de empresas petroleras y de servicios en Vaca Muerta, aplicar deducciones configurables bajo **Criterio Percibido**, registrar gastos extraordinarios y liquidar automaticamente los dividendos a cada inversor del pool.

## Stack Tecnologico
* **Framework**: Next.js 16 (App Router) + React 19 + TypeScript strict
* **Estilos**: Tailwind CSS v4 sobre base TailAdmin Light Theme (`#f9fafb` canvas, `#ffffff` cards, bordes 1px `#e4e7ec`, acento `#465fff`)
* **Iconografia**: Lucide React
* **Estado**: React Context (`SurDataContext`) en memoria con datos mock realistas (`src/data/sur-mock.ts`)

## Modelo de Negocio: Pool de Rentas RDLS 1
1. **Criterio Percibido**: Solo ingresan a la bolsa distribuible del mes las reservas y facturas con estado `Cobrado`. Las facturas `Pendiente` quedan visibles como cartera a cobrar sin distorsionar la liquidacion efectiva.
2. **Deducciones sobre Cobrado Neto**:
   * Comercializadora y Mantenimiento: 30%
   * Fiduciario: 12%
   * Prestadora de Servicios y Seguros: 7%
   * Gastos Extraordinarios del mes: monto fijo descontado antes de distribuir
3. **Distribucion entre Inversores (100%)**:
   * Juan Perez (12.5% | Depto 50% 1A)
   * Maria Gomez (12.5% | Depto 50% 1A)
   * Inversora S.A. (25.0% | Deptos 50% 1B+1C)
   * Carlos Rodriguez (25.0% | Deptos 50% 1B+1C)
   * Grupo Inmobiliario Sur (12.5% | Depto 50% 1D)
   * Fideicomiso RDLS (12.5% | Depto 50% 1D)

## Estructura de Rutas
* `/` : Resumen Ejecutivo del Pool RDLS 1
* `/facturacion` : Facturacion Corporativa y Cobranzas (ARS / USD con tipo de cambio)
* `/liquidacion` : Liquidacion Mensual y Pagos a Inversores (CBU, TXN)
* `/gastos` : Configuracion de Deducciones y Gastos Extraordinarios
* `/portal` : Portal de Transparencia del Inversor

## Registro de Decisiones
* [ADR 001: Prototipo Frontend en Memoria](./decisions/001-frontend-prototype.md)
