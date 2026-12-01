# Documentación de endpoints — Farmacia App

**URL base:** `http://localhost/movil_api` (se configura en `src/environments/environment.ts`)
**Formato:** JSON (`Content-Type: application/json`)
**Autenticación:** token de sesión en cada petición: `Authorization: Bearer <token>` (se obtiene con `login.php`)

## Formato de respuesta

```json
// Éxito
{ "success": true, "message": "OK", "data": { } }

// Error
{ "success": false, "message": "Descripción del problema", "errors": { "campo": "detalle" } }
```

| Código | Significado |
|---|---|
| 200 / 201 | Operación correcta / registro creado |
| 204 | Respuesta a la petición previa (preflight) de CORS |
| 401 | Sin sesión, token inválido o vencido |
| 403 | El puesto del usuario no tiene permiso |
| 404 | Registro no encontrado |
| 405 | Método HTTP no permitido en ese endpoint |
| 409 / 422 | Dato duplicado o inválido (stock insuficiente, correo repetido…) |
| 503 | La API no puede conectarse a MySQL |

## Endpoints

| Endpoint | Métodos | Descripción |
|---|---|---|
| `ping.php` | GET | Comprueba que Apache y MySQL responden (sin sesión). La app lo usa para detectar si hay conexión |
| `login.php` | POST | Inicia sesión con correo **o** número de contacto + contraseña |
| `logout.php` | POST | Cierra la sesión (invalida el token) |
| `perfil.php` | GET | Usuario de la sesión con sus permisos |
| `usuarios.php` | GET, POST, PUT, PATCH, DELETE | Usuarios del sistema |
| `roles.php` | GET, POST, PUT, PATCH, DELETE | Puestos de trabajo |
| `clientes.php` | GET, POST, PUT, PATCH, DELETE | Clientes |
| `proveedores.php` | GET, POST, PUT, PATCH, DELETE | Proveedores |
| `medicamentos.php` | GET, POST, PUT, PATCH, DELETE | Inventario de medicamentos |
| `ventas.php` | GET, POST, PUT, PATCH, DELETE | Ventas (descuentan stock) |
| `cotizaciones.php` | GET, POST, PUT, PATCH, DELETE | Cotizaciones (no descuentan stock) |
| `cotizaciones.php?id=N&accion=convertir` | POST | Convierte una cotización en venta |
| `finanzas.php` | GET | Resumen financiero (solo Administrador) |

### Convención de los recursos (CRUD)

| Operación | Petición | Efecto |
|---|---|---|
| Listar | `GET recurso.php` | Devuelve todos los registros |
| Consultar | `GET recurso.php?id=N` | Devuelve un registro |
| Crear | `POST recurso.php` + cuerpo | Crea y devuelve el registro |
| Reemplazar | `PUT recurso.php?id=N` + cuerpo completo | Reemplaza **todos** los campos |
| Modificar | `PATCH recurso.php?id=N` + solo los campos a cambiar | Cambia únicamente lo enviado |
| Eliminar | `DELETE recurso.php?id=N` | Elimina el registro |

## Modelos JSON

**Login** — `POST login.php`
```json
// petición
{ "usuario": "admin@farmacia.com", "password": "Admin123" }
// respuesta (data)
{ "token": "a1b2c3…", "usuario": { "id_usuario": 1, "nombre": "Admin", "rol": "Administrador",
  "permisos": { "medicamentos": ["leer", "crear", "editar", "eliminar"] } } }
```

**Medicamento** — `medicamentos.php`
```json
{ "nombre": "Paracetamol 500 mg", "lote": "L2406", "fecha_caducidad": "2027-06-30",
  "requiere_receta": false, "id_proveedor": 1, "stock": 120, "precio_compra": 18.5, "precio_venta": 29.9 }
```
La respuesta agrega `id_medicamento`, `proveedor` (nombre) y `estado_caducidad` (`vigente`, `por_vencer` ≤ 30 días o `vencido`).
Los puestos sin permiso de crear medicamentos no reciben `precio_compra`.

**Cliente** — `clientes.php`: `{ "nombre", "apellido", "domicilio", "telefono" }`
**Proveedor** — `proveedores.php`: `{ "nombre", "direccion" }`
**Rol** — `roles.php`: `{ "nombre" }`
**Usuario** — `usuarios.php`: `{ "nombre", "apellido", "edad" (≥ 18), "id_rol", "telefono", "correo", "password" (solo al crear, mín. 6) }`

**Venta / cotización** — `ventas.php`, `cotizaciones.php`
```json
{ "id_cliente": 1, "impuesto": 16, "detalles": [ { "id_medicamento": 1, "cantidad": 2 } ] }
```
El servidor calcula `subtotal` (precio × cantidad), `total` (subtotal + impuesto) y la `fecha`.
Una venta descuenta stock (y lo devuelve al eliminarse); una cotización solo verifica existencia.

**Ajuste de stock con PATCH** — `PATCH medicamentos.php?id=3`
```json
{ "stock": 45 }
```

## Permisos por puesto

| Recurso | Administrador | Almacenista | Empleado |
|---|---|---|---|
| usuarios, roles | todo | — | — |
| clientes | todo | — | leer, crear, editar |
| proveedores | todo | leer | — |
| medicamentos | todo | leer, crear, editar | leer |
| ventas | todo | — | leer (solo las suyas), crear |
| cotizaciones | todo | — | leer, crear, editar |
| finanzas | leer | — | — |

(Definidos en `movil_api/core/auth.php`, constante `PERMISOS`.)
