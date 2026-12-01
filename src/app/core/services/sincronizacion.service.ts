import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { ApiError, ApiService } from './api.service';
import { AlmacenService } from './almacen.service';
import { claveCache } from './cache.service';
import { ConexionService } from './conexion.service';
import { SesionService } from './sesion.service';
import { UiService } from './ui.service';

export type TipoOperacion = 'crear' | 'reemplazar' | 'modificar' | 'eliminar';

/** Cambio hecho sin conexión que está esperando a enviarse al servidor */
export interface OperacionPendiente {
  id: string;
  tipo: TipoOperacion;
  archivo: string;
  /** Nombre del campo identificador del registro (p. ej. "id_cliente") */
  campoId: string;
  /** Id del registro. Los registros creados sin conexión tienen un id temporal negativo */
  idRegistro?: number;
  datos?: Record<string, unknown>;
  creada: string;
  /** Mensaje del servidor si rechazó el cambio al sincronizar */
  error?: string;
}

const NOMBRES: Record<string, string> = {
  'clientes.php': 'cliente',
  'proveedores.php': 'proveedor',
  'medicamentos.php': 'medicamento',
};

const VERBOS: Record<TipoOperacion, string> = {
  crear: 'Alta de',
  reemplazar: 'Cambio en',
  modificar: 'Cambio en',
  eliminar: 'Baja de',
};

/**
 * Cola de cambios sin conexión + sincronización con el servidor.
 *
 * - Sin conexión, las altas, cambios y bajas se guardan en el dispositivo (Preferences) y se muestran en las listas.
 * - Al volver la conexión se envían en el mismo orden en que se hicieron (alta → cambio → baja).
 * - Si el servidor rechaza un cambio (dato inválido, permiso, duplicado…), queda marcado para revisarlo.
 * - Conflictos: gana el último cambio enviado (PATCH solo toca los campos modificados).
 */
@Injectable({ providedIn: 'root' })
export class SincronizacionService {
  private readonly api = inject(ApiService);
  private readonly almacen = inject(AlmacenService);
  private readonly conexion = inject(ConexionService);
  private readonly sesion = inject(SesionService);
  private readonly ui = inject(UiService);

  private readonly cola = signal<OperacionPendiente[]>([]);
  private cargada = false;

  readonly pendientes = this.cola.asReadonly();
  readonly conError = computed(() => this.cola().filter((op) => op.error));
  readonly sincronizando = signal(false);
  readonly ultimaSincronizacion = signal<string | null>(null);
  /** Aumenta cada vez que una sincronización envía cambios: las listas lo usan para recargarse */
  readonly ciclos = signal(0);

  constructor() {
    void this.cargar();
    // Cada vez que la conexión regresa se sincroniza sola
    effect(() => {
      if (this.conexion.enLinea()) {
        untracked(() => void this.sincronizar());
      }
    });
  }

  describir(op: OperacionPendiente): string {
    const nombre = NOMBRES[op.archivo] ?? op.archivo.replace('.php', '');
    const detalle = typeof op.datos?.['nombre'] === 'string' ? ` «${op.datos['nombre']}»` : '';
    return `${VERBOS[op.tipo]} ${nombre}${detalle}`;
  }

  /** Guarda un cambio hecho sin conexión (combinándolo con otros pendientes del mismo registro) */
  async encolar(op: Omit<OperacionPendiente, 'id' | 'creada'>): Promise<void> {
    const lista = [...this.cola()];
    const nueva = (): OperacionPendiente => ({ ...op, id: crypto.randomUUID(), creada: new Date().toISOString() });
    const mismoRegistro = (o: OperacionPendiente): boolean => o.archivo === op.archivo && o.idRegistro === op.idRegistro;
    const temporal = op.idRegistro !== undefined && op.idRegistro < 0;

    if (op.tipo === 'crear') {
      lista.push(nueva());
    } else if (temporal) {
      // El registro aún no existe en el servidor: el cambio se funde con su alta pendiente (o la cancela)
      const i = lista.findIndex((o) => o.tipo === 'crear' && mismoRegistro(o));
      if (i >= 0) {
        if (op.tipo === 'eliminar') {
          lista.splice(i, 1);
        } else {
          lista[i] = { ...lista[i], datos: { ...lista[i].datos, ...op.datos }, error: undefined };
        }
      }
    } else if (op.tipo === 'eliminar') {
      // Si se va a borrar, los cambios pendientes del mismo registro ya no importan
      const restantes = lista.filter((o) => !(mismoRegistro(o) && o.tipo !== 'crear'));
      restantes.push(nueva());
      lista.splice(0, lista.length, ...restantes);
    } else {
      const i = lista.findIndex((o) => mismoRegistro(o) && (o.tipo === 'modificar' || o.tipo === 'reemplazar'));
      if (i >= 0) {
        const tipo = lista[i].tipo === 'reemplazar' || op.tipo === 'reemplazar' ? 'reemplazar' : 'modificar';
        lista[i] = { ...lista[i], tipo, datos: { ...lista[i].datos, ...op.datos }, error: undefined };
      } else {
        lista.push(nueva());
      }
    }

    this.cola.set(lista);
    await this.persistir();
    void this.ui.aviso(
      'Sin conexión: el cambio se guardó en este dispositivo y se enviará cuando regrese la conexión.',
      'warning',
    );
  }

  /** Superpone los cambios pendientes a la lista descargada, para que lo hecho sin conexión se vea de inmediato */
  aplicar<T>(archivo: string, campoId: string, lista: T[]): T[] {
    let resultado = [...lista] as Record<string, unknown>[];
    for (const op of this.cola().filter((o) => o.archivo === archivo)) {
      if (op.tipo === 'crear') {
        resultado.push({ ...op.datos, [campoId]: op.idRegistro, pendiente: true });
      } else if (op.tipo === 'eliminar') {
        resultado = resultado.filter((r) => r[campoId] !== op.idRegistro);
      } else {
        resultado = resultado.map((r) => (r[campoId] === op.idRegistro ? { ...r, ...op.datos, pendiente: true } : r));
      }
    }
    return resultado as T[];
  }

  /** Envía al servidor los cambios pendientes. forzar = reintentar también los que fueron rechazados */
  async sincronizar(forzar = false): Promise<void> {
    if (!this.cargada || this.sincronizando() || !this.sesion.token || !this.conexion.enLinea()) {
      return;
    }
    if (!this.cola().some((op) => forzar || !op.error)) {
      return;
    }

    this.sincronizando.set(true);
    const intentadas = new Set<string>();
    const afectados = new Set<string>();
    let enviadas = 0;
    let rechazadas = 0;

    try {
      for (;;) {
        const op = this.cola().find((o) => !intentadas.has(o.id) && (forzar || !o.error));
        if (!op) {
          break;
        }
        intentadas.add(op.id);
        try {
          await this.enviar(op);
          await this.quitar(op.id);
          afectados.add(op.archivo);
          enviadas++;
        } catch (error) {
          if (error instanceof ApiError && error.esFalloDeConexion) {
            break; // se perdió la conexión a medio camino: lo que falta se enviará después
          }
          rechazadas++;
          await this.marcarError(op.id, error instanceof Error ? error.message : 'El servidor no aceptó el cambio.');
        }
      }
    } finally {
      this.sincronizando.set(false);
    }

    // La copia local se actualiza con lo que ahora tiene el servidor
    await Promise.all(
      [...afectados].map((archivo) =>
        this.api
          .get(archivo)
          .then((datos) => this.almacen.guardar(claveCache(archivo), datos))
          .catch(() => undefined),
      ),
    );

    if (enviadas > 0) {
      const ahora = new Date().toISOString();
      this.ultimaSincronizacion.set(ahora);
      await this.almacen.guardar('ultima_sincronizacion', ahora);
      this.ciclos.update((n) => n + 1);
    }
    if (rechazadas > 0) {
      void this.ui.aviso(
        `${rechazadas} cambio(s) no fueron aceptados por el servidor. Revísalos en Sincronización.`,
        'danger',
      );
    } else if (enviadas > 0) {
      void this.ui.aviso(`Sincronizado: ${enviadas} cambio(s) enviado(s) al servidor.`, 'success');
    }
  }

  async reintentar(id: string): Promise<void> {
    this.cola.update((lista) => lista.map((o) => (o.id === id ? { ...o, error: undefined } : o)));
    await this.persistir();
    await this.sincronizar();
  }

  async descartar(id: string): Promise<void> {
    const op = this.cola().find((o) => o.id === id);
    // Si se descarta un alta, también se descartan los cambios que dependían de ese registro temporal
    this.cola.update((lista) =>
      lista.filter((o) => o.id !== id && !(op?.tipo === 'crear' && o.archivo === op.archivo && o.idRegistro === op.idRegistro)),
    );
    await this.persistir();
    this.ciclos.update((n) => n + 1);
  }

  private async enviar(op: OperacionPendiente): Promise<void> {
    switch (op.tipo) {
      case 'crear': {
        const creado = await this.api.post<Record<string, unknown>>(op.archivo, op.datos);
        const idReal = creado?.[op.campoId];
        if (typeof idReal === 'number' && op.idRegistro !== undefined) {
          await this.reemplazarIdTemporal(op.idRegistro, idReal);
        }
        return;
      }
      case 'reemplazar':
        await this.api.put(op.archivo, op.datos, { id: op.idRegistro as number });
        return;
      case 'modificar':
        await this.api.patch(op.archivo, op.datos, { id: op.idRegistro as number });
        return;
      case 'eliminar':
        await this.api.delete(op.archivo, { id: op.idRegistro as number });
    }
  }

  /** Cuando un alta recibe su id real, los cambios pendientes que la mencionaban pasan a usar ese id */
  private async reemplazarIdTemporal(temporal: number, real: number): Promise<void> {
    this.cola.update((lista) =>
      lista.map((o) => {
        let datos = o.datos;
        if (datos) {
          datos = { ...datos };
          for (const clave of Object.keys(datos)) {
            if (clave.startsWith('id_') && datos[clave] === temporal) {
              datos[clave] = real;
            }
          }
        }
        return { ...o, idRegistro: o.idRegistro === temporal ? real : o.idRegistro, datos };
      }),
    );
    await this.persistir();
  }

  private async quitar(id: string): Promise<void> {
    this.cola.update((lista) => lista.filter((o) => o.id !== id));
    await this.persistir();
  }

  private async marcarError(id: string, mensaje: string): Promise<void> {
    this.cola.update((lista) => lista.map((o) => (o.id === id ? { ...o, error: mensaje } : o)));
    await this.persistir();
  }

  private async persistir(): Promise<void> {
    await this.almacen.guardar('cola', this.cola());
  }

  private async cargar(): Promise<void> {
    this.cola.set((await this.almacen.leer<OperacionPendiente[]>('cola')) ?? []);
    this.ultimaSincronizacion.set(await this.almacen.leer<string>('ultima_sincronizacion'));
    this.cargada = true;
    void this.sincronizar();
  }
}
