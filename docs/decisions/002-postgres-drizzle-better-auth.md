# ADR 002: Migracion a PostgreSQL 16, Drizzle ORM y Better Auth

## Estado
Aceptado

## Contexto
Luego de validar el flujo operativo y financiero con el prototipo en memoria (`ADR 001`), el proyecto necesito persistencia real para reservas corporativas, gastos fijos y extraordinarios, configuraciones de deducciones por mes y desarrollo, estado de unidades (`estadoEtapa`), pagos a inversores, comprobantes adjuntos, automatizaciones y autenticacion de usuarios.

## Decision
* **Base de Datos PostgreSQL 16**: Desplegar PostgreSQL 16 en contenedor Docker local (`docker-compose.yml`, puerto `5433:5432`, base `sur_desarrollos`) como almacenamiento relacional principal.
* **ORM y Esquema Tipado**: Adoptar Drizzle ORM (`drizzle-orm` + `pg`) con definicion centralizada en `src/db/schema.ts`, conexion en `src/db/index.ts` y carga inicial en `src/db/seed.ts`.
* **Capa de API REST en Next.js App Router**: Implementar endpoints bajo `src/app/api/*` (`/api/pool`, `/api/reservas`, `/api/gastos`, `/api/deducciones`, `/api/pagos`, `/api/comprobantes`, `/api/unidades`, `/api/inversores`, `/api/usuarios`, `/api/automatizaciones`, `/api/cron/automatizaciones`, `/api/mail/send`, `/api/health`) para desacoplar la interfaz de la base de datos.
* **Autenticacion con Better Auth**: Integrar `better-auth` con el adaptador de Drizzle en `src/lib/auth.ts`, rutas `/api/auth/[...all]`, cliente `src/lib/auth-client.ts` y compuerta `DemoAuthGate` en `src/components/DemoAuthGate.tsx`.
* **Sincronizacion en `SurDataContext`**: Mantener la interfaz reactiva existente en `src/context/SurDataContext.tsx` conectada al backend mediante peticiones a los endpoints REST, preservando las reglas de Criterio Percibido y permitiendo la generacion de PDFs (`jspdf`) y envio de correos (`nodemailer`).

## Consecuencias
* Todos los cambios operativos realizados desde la interfaz (cobranzas, gastos fijos y extraordinarios inline, estados de unidades, liquidaciones, comprobantes y plantillas) persisten entre sesiones en PostgreSQL.
* La separacion entre esquema Drizzle, rutas `/api/*` y `SurDataContext` permite operar en entorno local con Docker o conectar una instancia PostgreSQL gestionada ajustando `DATABASE_URL`.
* El envio de correos mediante `nodemailer` soporta configuracion SMTP por variables de entorno y modo simulado seguro en desarrollo cuando no hay credenciales SMTP definidas.
