# Farmacia App

Aplicación móvil (Ionic + Angular) con API en PHP para la gestión de una
farmacia / distribuidora médica: control de inventario de medicamentos,
proveedores, clientes, ventas, cotizaciones y finanzas, con acceso
diferenciado según el puesto de trabajo del usuario.

## Objetivo

Digitalizar la operación diaria de una farmacia reemplazando el control manual
por una app con roles definidos, control de stock en tiempo real (incluyendo
fecha de caducidad y lote por medicamento), generación de cotizaciones
convertibles en venta, y un panel de finanzas para la administración.

## Roles de usuario

| Rol | Puede hacer |
|---|---|
| Administrador | Ver finanzas, stock, registrar/eliminar usuarios, proveedores y medicamentos |
| Almacenista | Registrar medicamentos, mantener el stock, ver proveedores |
| Empleado | Registrar ventas y cotizaciones (no ve información financiera) |

## Tecnologías

- **Frontend:** Ionic 8 + Angular 22 (NgModules), TypeScript
- **Backend:** PHP 8 (API REST propia, sin framework) con métodos GET, POST, PUT, PATCH y DELETE
- **Base de datos:** MySQL / MariaDB (XAMPP)
- **Autenticación:** tokens de sesión (Bearer token) contra la tabla `sesiones`

## Estructura del proyecto

```
movil_api/           API en PHP (un archivo por recurso: medicamentos.php, ventas.php, etc.)
  core/               Motor genérico de CRUD, autenticación y validación
  database.sql        Esquema completo de la base de datos + datos iniciales
Movil_II/            App Ionic/Angular
  src/app/core/       Modelos, servicios y configuración compartida
  src/app/pages/      Una carpeta por vista (login, medicamentos, ventas, etc.)
  src/app/shared/     Componentes reutilizados por ventas y cotizaciones
```

## Cómo correr el proyecto

1. Copia `movil_api` a `htdocs` de tu XAMPP e importa `database.sql`.
2. Enciende Apache y MySQL desde el panel de XAMPP.
3. En la carpeta de la app: `npm install` y luego `ionic serve`.
4. Entra con `admin@farmacia.com` / `Admin123`.

## Uso de IA en el desarrollo

Este proyecto se desarrolló con apoyo de Claude (Anthropic) para: generar la
estructura inicial del CRUD, la API en PHP y las vistas en Ionic/Angular a
partir de una especificación de requerimientos, y posteriormente adaptar el
concepto de negocio de materiales de construcción a farmacia. El detalle de
los prompts usados y qué se aceptó, modificó o descartó está documentado por
separado en la evidencia entregada.
