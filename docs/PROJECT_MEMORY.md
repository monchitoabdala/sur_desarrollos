# Sur Desarrollos | Pool de Rentas: Memoria del Proyecto

## Vision General
Plataforma ejecutiva para la administracion del Pool de Rentas de desarrollos inmobiliarios operados por **Sur Desarrollos** (RDLS 1 y RDLS 2 en Rincon de los Sauces, Neuquen). Centraliza la facturacion corporativa de empresas petroleras y de servicios, aplica deducciones configurables bajo **Criterio Percibido**, discrimina gastos fijos y gastos extraordinarios, gestiona el estado comercial de las unidades, genera liquidaciones en PDF y registra pagos y notificaciones a inversores con persistencia en PostgreSQL.

## Stack Tecnologico
* **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript strict
* **Estilos**: Tailwind CSS v4 sobre base TailAdmin Light Theme (`#f9fafb` canvas, `#ffffff` cards, bordes 1px `#e4e7ec`, acento `#465fff`)
* **Iconografia**: Lucide React
* **Base de Datos y ORM**: PostgreSQL 16 (Docker local en puerto `5433` via `docker-compose.yml`) + Drizzle ORM (`src/db/index.ts`, `src/db/schema.ts`, `src/db/seed.ts`)
* **Autenticacion**: Better Auth (`src/lib/auth.ts`, `src/lib/auth-client.ts`, `/api/auth/[...all]`) con compuerta de acceso `DemoAuthGate` (`src/components/DemoAuthGate.tsx`)
* **Correos y PDF**: Nodemailer (`src/app/api/mail/send/route.ts`, con envio SMTP o modo simulado cuando no hay credenciales SMTP configuradas) y generacion de liquidaciones en PDF con `jspdf` (`src/lib/generateLiquidacionPdf.ts`)

## Arquitectura Actual
* **Persistencia PostgreSQL (`src/db/schema.ts`)**: Tablas de dominio `desarrollos`, `unidades_detalle`, `inversores`, `reservas`, `gastos_extra`, `categorias_gasto`, `deducciones_config`, `pagos_inversores`, `comprobantes`, `automatizaciones_config`, `usuarios`, junto con las tablas de autenticacion `user`, `session`, `account` y `verification`.
* **API REST en Next.js App Router (`src/app/api/*`)**: Endpoints dedicados para lectura consolidada (`/api/pool`), salud del servicio (`/api/health`), autenticacion (`/api/auth/[...all]`), reservas (`/api/reservas`, `/api/reservas/[id]`), gastos y categorias (`/api/gastos`, `/api/gastos/[id]`, `/api/gastos/categorias`), deducciones (`/api/deducciones`), pagos a inversores (`/api/pagos`), comprobantes (`/api/comprobantes`, `/api/comprobantes/[id]`), unidades (`/api/unidades`, `/api/unidades/[codigo]`), inversores (`/api/inversores`, `/api/inversores/[id]`), usuarios (`/api/usuarios`, `/api/usuarios/[id]`), automatizaciones y cron (`/api/automatizaciones`, `/api/cron/automatizaciones`) y envio de correos (`/api/mail/send`).
* **Estado Sincronizado (`src/context/SurDataContext.tsx`)**: Carga el estado inicial desde `/api/pool` y sincroniza mutaciones contra las rutas REST, manteniendo reglas de calculo bajo Criterio Percibido.
* **Desglose de Gastos Fijos y Gastos Extraordinarios**: El resumen mensual separa `gastosFijos` y `gastosExtraordinariosUnicos` (`gastosExtraordinarios`), permitiendo edicion y carga inline desde el panel principal en Resumen (`IngresosDonutChart`) y su detalle itemizado en la liquidacion y en el PDF generado (`generateLiquidacionPdf.ts`).
* **Persistencia de Etapas de Unidades**: Cada unidad en `unidades_detalle` persiste su etapa (`estadoEtapa`) mediante `/api/unidades` y `/api/unidades/[codigo]`.
* **Grafico de Tendencia Dinamico**: `TendenciaAreaChart` (`src/components/dashboard/TendenciaAreaChart.tsx`) ajusta su altura dinamicamente en el contenedor compartido del Resumen Ejecutivo.

## Modelo de Negocio: Pool de Rentas
1. **Criterio Percibido**: Solo ingresan a la bolsa distribuible del mes las reservas y facturas con estado `Cobrado`. Las facturas `Pendiente` quedan visibles como cartera a cobrar sin distorsionar la liquidacion efectiva.
2. **Deducciones sobre Cobrado Neto**:
   * Comercializadora y Mantenimiento (porcentaje configurable por desarrollo y mes)
   * Fiduciario (porcentaje configurable por desarrollo y mes)
   * Prestadora de Servicios y Seguros (porcentaje configurable por desarrollo y mes)
   * Gastos Fijos y Gastos Extraordinarios del mes descontados antes de distribuir
3. **Distribucion entre Inversores**: Reparto proporcional segun el porcentaje de participacion de cada inversor registrado en `inversores` y seguimiento mensual de transferencias (`codigoTxn`, comprobantes adjuntos, envio de correo y WhatsApp) en `pagos_inversores`.

## Estructura de Rutas (`src/app/`)
* `/` : Resumen Ejecutivo del Pool (panel de ingresos, grafico de tendencia y tabla de liquidaciones del mes)
* `/facturacion` : Facturacion Corporativa y Cobranzas (ARS / USD con tipo de cambio)
* `/liquidacion` : Liquidacion Mensual y Pagos a Inversores (CBU, TXN, comprobantes, PDF, correo y WhatsApp)
* `/liquidacion/nueva` : Generacion y configuracion de nueva liquidacion mensual
* `/gastos` : Configuracion de Deducciones, Gastos Fijos y Gastos Extraordinarios
* `/unidades` : Listado y gestion de unidades del desarrollo
* `/unidades/[codigo]` : Detalle de unidad y actualizacion de etapa (`estadoEtapa`)
* `/inversores/[id]` : Ficha e historial del inversor
* `/portal` : Portal de Transparencia del Inversor
* `/configuracion` : Configuracion de automatizaciones y plantillas de correo
* `/roles` : Gestion de usuarios, roles y permisos del sistema
* `/perfil` : Perfil del usuario autenticado

## Registro de Decisiones
* [ADR 001: Prototipo Frontend en Memoria](./decisions/001-frontend-prototype.md)
* [ADR 002: Migracion a PostgreSQL 16, Drizzle ORM y Better Auth](./decisions/002-postgres-drizzle-better-auth.md)
