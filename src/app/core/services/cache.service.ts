import { Injectable, inject } from '@angular/core';

import { ApiError } from './api.service';
import { AlmacenService } from './almacen.service';
import { ConexionService } from './conexion.service';

/** Clave donde se guarda la copia local de un endpoint (también la usa la sincronización) */
export const claveCache = (archivo: string): string => `cache:${archivo}`;

/**
 * Estrategia de caché "red primero": se consulta al servidor y se guarda una copia en el dispositivo;
 * si no hay conexión, se muestra la última copia guardada.
 */
@Injectable({ providedIn: 'root' })
export class CacheService {
  private readonly almacen = inject(AlmacenService);
  private readonly conexion = inject(ConexionService);

  async conCache<T>(archivo: string, obtener: () => Promise<T>): Promise<T> {
    try {
      const datos = await obtener();
      await this.almacen.guardar(claveCache(archivo), datos);
      return datos;
    } catch (error) {
      if (!(error instanceof ApiError && error.esFalloDeConexion)) {
        throw error;
      }
      const copia = await this.almacen.leer<T>(claveCache(archivo));
      if (copia === null) {
        throw new ApiError(
          'No hay conexión y todavía no hay datos guardados en este dispositivo. Conéctate al menos una vez para descargarlos.',
          0,
        );
      }
      this.conexion.mostrandoDatosLocales.set(true);
      return copia;
    }
  }
}
