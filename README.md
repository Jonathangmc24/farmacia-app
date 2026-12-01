# Farmacia App

Aplicación móvil (Ionic + Angular) con API REST en PHP para la gestión de una farmacia / distribuidora
médica: inventario de medicamentos (con lote y caducidad), proveedores, clientes, ventas, cotizaciones y
finanzas, con acceso diferenciado según el puesto del usuario y **funcionamiento sin conexión**.

## Objetivo

Digitalizar la operación diaria de una farmacia reemplazando el control manual por una app con roles definidos,
control de stock en tiempo real, cotizaciones convertibles en venta y un panel de finanzas, que sigue siendo
útil aunque se pierda la conexión con el servidor.

## Funcionalidades

- **Autenticación** con correo o número de contacto; token de sesión en cada petición.
- **Roles y permisos:** Administrador, Almacenista y Empleado (menú y pantallas según el puesto).
- **CRUD completo** de usuarios, puestos, clientes, proveedores, medicamentos, ventas y cotizaciones (GET, POST, PUT, PATCH, DELETE).
- **Persistencia local** (Capacitor Preferences): los datos consultados quedan guardados en el dispositivo.
- **Modo sin conexión:** detección de conexión, datos desde la copia local, altas/cambios/bajas de clientes, proveedores y medicamentos en cola y **sincronización automática** al volver la conexión.
- **Manejo de errores** con mensajes claros, barra de progreso y aviso “Guardando…”.
- **Geolocalización (Capacitor):** permiso de ubicación, coordenadas en pantalla, seguimiento en vivo y cálculo de distancia y radio de reparto a domicilio.
- **Sensores (Capacitor):** acelerómetro y orientación, detección de sacudidas (agitar para sincronizar), batería con modo ahorro y vibración.
- **Aplicación dependiente del contexto:** reglas según ubicación, conexión, batería, hora y puesto (ventas solo en la farmacia con conexión, ahorro de batería, tema por hora y sincronización al llegar), con simulador y bitácora de decisiones.
- **Multimedia e interacción:** gráficas de barras interactivas (Finanzas), videos con efectos, animaciones y sonidos.

## Tecnologías

- **Frontend:** Ionic + Angular (NgModules), TypeScript, Axios, Capacitor (Preferences)
- **Backend:** PHP 8 (API REST propia) sobre Apache
- **Base de datos:** MySQL / MariaDB (XAMPP)

## Documentación

- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — diagramas cliente → API → base de datos, caché y sincronización
- [`docs/ENDPOINTS.md`](docs/ENDPOINTS.md) — endpoints, métodos HTTP, modelos JSON y permisos
- `movil_api/database.sql` — modelo de datos (tablas y relaciones)

## Estructura

```
movil_api/            API en PHP (un archivo por recurso) + database.sql
Movil_II_farmacia/
  src/app/core/         modelos, servicios (API, CRUD, caché, conexión, sincronización) y utilidades
  src/app/pages/        una carpeta por vista (login, medicamentos, ventas, sincronización…)
  src/app/shared/       componentes compartidos (formulario de venta, video…)
  docs/                 documentación de arquitectura y endpoints
```

## Cómo correr el proyecto

1. Copia `movil_api` a `htdocs` de XAMPP y enciende Apache y MySQL.
2. Importa la base: `mysql -u root < movil_api/database.sql`
3. En la carpeta de la app: `npm install` y luego `ionic serve`.
4. Entra con `admin@farmacia.com` / `Admin123`.

### Probar el modo sin conexión

1. Inicia sesión y abre Clientes, Proveedores y Medicamentos (así se guarda la copia local).
2. Apaga Apache o MySQL en XAMPP (o desactiva la red en las herramientas del navegador → pestaña *Network* → *Offline*).
3. La app muestra la franja roja “sin conexión”, sigue mostrando los datos y permite dar de alta, editar y eliminar; los cambios aparecen con la insignia **Pendiente de sincronizar**.
4. Cierra y vuelve a abrir la app: los cambios pendientes siguen ahí.
5. Enciende de nuevo Apache y MySQL: la app se sincroniza sola (también puedes usar el menú **Sincronización**).

## Pruebas

- Compilación de producción: `ionic build`
- Análisis estático: `npx eslint src`
- Auditoría de dependencias: `npm audit --omit=dev`
- La lógica de sincronización, geolocalización, sensores y contexto se probó con 55 pruebas automáticas (datos simulados).

## Uso de IA en el desarrollo

El proyecto se desarrolló con apoyo de Claude (Anthropic): estructura del CRUD, API en PHP, vistas Ionic/Angular,
adaptación del concepto de negocio (de materiales de construcción a farmacia), y capa de persistencia local,
modo sin conexión y sincronización. La bitácora de prompts y qué código se aceptó, modificó o descartó se entrega por separado.
