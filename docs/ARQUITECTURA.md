# Arquitectura — Farmacia App (cliente-servidor con modo sin conexión)

## 1. Cliente → API → Base de datos

```mermaid
flowchart LR
    subgraph Cliente["Cliente móvil (Ionic + Angular)"]
        P["Páginas / Vistas"] --> S["Servicios de datos\n(CrudService)"]
        S --> A["ApiService\n(Axios)"]
        S --> C[("Copia local\nCapacitor Preferences")]
        S --> Q["Cola de cambios\nsin conexión"]
    end
    A -- "HTTP + JSON\nBearer token" --> API["API REST en PHP\n(Apache · XAMPP)"]
    API -- "PDO" --> DB[("MySQL\nfarmacia_db")]
```

- **Cliente:** las páginas nunca llaman a la API directamente; usan los servicios (`ClientesService`, `MedicamentosService`…), que heredan de `CrudService`.
- **API:** un archivo PHP por recurso; valida datos, permisos por puesto y responde siempre con el mismo formato JSON.
- **Base de datos:** MySQL con integridad referencial; el servidor calcula totales y descuenta stock.

## 2. Lectura con caché (red primero)

```mermaid
sequenceDiagram
    participant P as Página
    participant S as CrudService
    participant L as Copia local
    participant A as API
    P->>S: listar()
    S->>A: GET recurso.php
    alt el servidor responde
        A-->>S: datos
        S->>L: guarda la copia
        S-->>P: datos
    else sin conexión / servidor caído
        S->>L: lee la última copia
        L-->>S: datos guardados
        S-->>P: datos + cambios pendientes aplicados
    end
```

## 3. Escritura sin conexión y sincronización

```mermaid
sequenceDiagram
    participant U as Usuario
    participant S as CrudService
    participant Q as Cola (Preferences)
    participant Y as SincronizacionService
    participant A as API
    U->>S: crear / editar / eliminar
    alt hay conexión
        S->>A: POST / PUT / PATCH / DELETE
        A-->>S: respuesta
    else sin conexión
        S->>Q: guarda la operación (id temporal negativo en altas)
        S-->>U: "Guardado en el dispositivo" + insignia "Pendiente"
    end
    Note over Y: ConexionService detecta que regresó la conexión<br/>(evento online o ping.php responde)
    Y->>Q: lee las operaciones en orden
    loop cada operación
        Y->>A: envía (reemplaza ids temporales por los reales)
        alt aceptada
            A-->>Y: OK → se quita de la cola
        else rechazada (validación, permiso…)
            A-->>Y: error → se marca con el motivo para revisarla
        else se pierde la conexión
            Y-->>Q: se detiene; lo que falta se conserva
        end
    end
    Y->>A: GET de los recursos afectados
    Y->>Q: actualiza la copia local
```

## 4. Decisiones de diseño

| Decisión | Motivo |
|---|---|
| Persistencia con **Capacitor Preferences** | Sirve en navegador (localStorage) y en Android/iOS (almacenamiento nativo) sin plugins nativos extra |
| Escritura sin conexión solo en **clientes, proveedores y medicamentos** | Son catálogos sencillos. Ventas, cotizaciones, usuarios y puestos exigen conexión porque el servidor debe validar stock y permisos en el momento |
| Ids temporales **negativos** | Permiten editar o borrar un alta pendiente y enlazarla con otros registros antes de que exista en el servidor |
| Conflictos: **gana el último cambio** | Simple y predecible; `PATCH` solo envía los campos modificados, así dos cambios en campos distintos no se pisan |
| Detección de conexión: evento `online/offline` **+ `ping.php`** | `navigator.onLine` no detecta un servidor o MySQL caídos; el ping sí |
| Al cerrar sesión se borra la copia local | La copia pertenece al usuario; otro puesto no debe verla |

## 5. Estados de la interfaz

- Franja inferior roja: **sin conexión** (indica si se muestran datos guardados y cuántos cambios esperan).
- Franja amarilla: hay cambios **por sincronizar** o se está sincronizando.
- Insignia **“Pendiente de sincronizar”** en cada registro creado o editado sin conexión.
- Barra de progreso arriba durante cualquier petición y aviso “Guardando…” en las escrituras.
- Página **Sincronización**: estado, última sincronización, cambios pendientes (reintentar / descartar).
