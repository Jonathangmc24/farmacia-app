import { inject } from '@angular/core';

import { ApiError, ApiService } from './api.service';
import { CacheService } from './cache.service';
import { ConexionService } from './conexion.service';
import { SincronizacionService } from './sincronizacion.service';

type Intento<R> = { hecho: true; valor: R } | { hecho: false };

/**
 * Operaciones CRUD de un endpoint de la API, con soporte sin conexión.
 * T = registro que devuelve la API; G = datos que se envían al guardar.
 *
 * - Lectura: red primero; si falla la conexión se usa la copia guardada en el dispositivo.
 * - Escritura: si no hay conexión (y el servicio lo permite) el cambio queda en la cola y se sincroniza después.
 */
export abstract class CrudService<T, G> {
  protected readonly api = inject(ApiService);
  private readonly cache = inject(CacheService);
  private readonly conexion = inject(ConexionService);
  private readonly sincronizacion = inject(SincronizacionService);

  /** Archivo PHP del endpoint, p. ej. "clientes.php" */
  protected abstract readonly archivo: string;

  /** Nombre del campo identificador de los registros, p. ej. "id_cliente" */
  protected abstract readonly campoId: string;

  /**
   * false: las escrituras exigen conexión. Se usa donde el servidor debe decidir en el momento
   * (ventas descuentan stock, usuarios y puestos son administración).
   */
  protected readonly escrituraSinConexion: boolean = true;

  async listar(): Promise<T[]> {
    const descargados = await this.cache.conCache(this.archivo, () => this.api.get<T[]>(this.archivo));
    return this.sincronizacion.aplicar(this.archivo, this.campoId, descargados);
  }

  async obtener(id: number): Promise<T> {
    if (id > 0 && this.conexion.enLinea()) {
      try {
        return await this.api.get<T>(this.archivo, { id });
      } catch (error) {
        if (!(error instanceof ApiError && error.esFalloDeConexion)) {
          throw error;
        }
      }
    }
    const registro = (await this.listar()).find((r) => (r as Record<string, unknown>)[this.campoId] === id);
    if (!registro) {
      throw new Error('Este registro no está guardado en el dispositivo. Conéctate para consultarlo.');
    }
    return registro;
  }

  async crear(datos: G): Promise<T> {
    const intento = await this.intentar(undefined, () => this.api.post<T>(this.archivo, datos));
    if (intento.hecho) {
      return intento.valor;
    }
    const idTemporal = -Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 1000);
    await this.sincronizacion.encolar({
      tipo: 'crear',
      archivo: this.archivo,
      campoId: this.campoId,
      idRegistro: idTemporal,
      datos: datos as Record<string, unknown>,
    });
    return { ...(datos as object), [this.campoId]: idTemporal, pendiente: true } as T;
  }

  /** PUT: reemplaza el registro completo (se envían todos los campos) */
  async reemplazar(id: number, datos: G): Promise<T> {
    const intento = await this.intentar(id, () => this.api.put<T>(this.archivo, datos, { id }));
    if (intento.hecho) {
      return intento.valor;
    }
    await this.sincronizacion.encolar({
      tipo: 'reemplazar',
      archivo: this.archivo,
      campoId: this.campoId,
      idRegistro: id,
      datos: datos as Record<string, unknown>,
    });
    return { ...(datos as object), [this.campoId]: id, pendiente: true } as T;
  }

  /** PATCH: modifica solo los campos enviados */
  async modificar(id: number, cambios: Partial<G>): Promise<T> {
    const intento = await this.intentar(id, () => this.api.patch<T>(this.archivo, cambios, { id }));
    if (intento.hecho) {
      return intento.valor;
    }
    await this.sincronizacion.encolar({
      tipo: 'modificar',
      archivo: this.archivo,
      campoId: this.campoId,
      idRegistro: id,
      datos: cambios as Record<string, unknown>,
    });
    return { ...(cambios as object), [this.campoId]: id, pendiente: true } as T;
  }

  async eliminar(id: number): Promise<null> {
    const intento = await this.intentar(id, () => this.api.delete(this.archivo, { id }));
    if (intento.hecho) {
      return intento.valor;
    }
    await this.sincronizacion.encolar({ tipo: 'eliminar', archivo: this.archivo, campoId: this.campoId, idRegistro: id });
    return null;
  }

  /**
   * Intenta la operación en el servidor. Devuelve { hecho: false } solo cuando no hay conexión y el cambio
   * puede guardarse en la cola; cualquier otro error (validación, permisos…) se propaga para mostrarlo.
   */
  private async intentar<R>(id: number | undefined, accion: () => Promise<R>): Promise<Intento<R>> {
    if (!this.escrituraSinConexion) {
      return { hecho: true, valor: await accion() };
    }
    // Un id negativo es un registro creado sin conexión que aún no existe en el servidor
    if (this.conexion.enLinea() && (id === undefined || id > 0)) {
      try {
        return { hecho: true, valor: await accion() };
      } catch (error) {
        if (!(error instanceof ApiError && error.esFalloDeConexion)) {
          throw error;
        }
      }
    }
    return { hecho: false };
  }
}
