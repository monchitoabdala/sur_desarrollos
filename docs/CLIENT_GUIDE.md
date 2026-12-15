# Guia Rapida de Uso | Sur Desarrollos: Pool de Rentas

## Acceso a la Plataforma
Al ingresar a la plataforma se presenta la pantalla de inicio de sesion. Una vez validado el acceso con usuario y contrasena, se habilita el panel completo segun el rol asignado y se mantiene la sesion activa en el navegador.

## Como navegar la plataforma
La barra lateral izquierda organiza la operacion mensual del Pool de Rentas en las siguientes secciones:

1. **Resumen Ejecutivo (`/`)**: Muestra los indicadores clave del mes seleccionado bajo criterio percibido: total facturado, cobrado neto, pendiente por cobrar, deducciones aplicadas, desglose de gastos fijos y gastos extraordinarios, grafico de tendencia historica y tabla de liquidaciones del mes. Desde el bloque de resumen tambien se pueden editar o agregar gastos extraordinarios de forma directa (inline) para ese periodo.
2. **Facturacion y Cobranzas (`/facturacion`)**: Listado de reservas corporativas con soporte para operaciones en ARS y en USD convertidas al tipo de cambio acordado. Permite registrar nuevas facturas, editar reservas y marcar facturas pendientes como cobradas.
3. **Liquidacion e Inversores (`/liquidacion` y `/liquidacion/nueva`)**: Detalle de la distribucion porcentual del pool, CBU y banco de cada inversor, estado de transferencia, carga de codigo de transaccion (`TXN`) y adjunto de comprobantes. Permite generar y descargar el recibo de liquidacion en formato PDF con el desglose de ingresos, deducciones, gastos fijos y gastos extraordinarios, asi como registrar o disparar notificaciones por correo electronico y WhatsApp usando las plantillas configuradas.
4. **Deducciones y Gastos (`/gastos`)**: Permite ajustar los porcentajes de comision (Comercializadora y Mantenimiento, Fiduciario, Prestadora de Servicios y Seguros), administrar categorias de gasto y cargar tanto gastos fijos como gastos extraordinarios del edificio.
5. **Unidades (`/unidades` y `/unidades/[codigo]`)**: Inventario de departamentos del desarrollo con superficie, piso, tipologia y actualizacion persistente de la etapa o estado comercial de cada unidad.
6. **Ficha de Inversor (`/inversores/[id]`) y Portal del Inversor (`/portal`)**: Vistas enfocadas en el detalle de participacion, cobros netos mensuales y comprobantes de transferencia de cada inversor.
7. **Configuracion, Roles y Perfil (`/configuracion`, `/roles`, `/perfil`)**: Administracion de reglas automaticas, plantillas de notificaciones por correo, usuarios del sistema con sus permisos y datos del perfil propio.

## Carga Administradora (Neuquen)
En la esquina superior derecha del encabezado esta disponible el boton para registrar nuevas reservas o facturas corporativas en ARS o USD desde la administracion, impactando de inmediato en la base de datos y en los calculos del pool.
