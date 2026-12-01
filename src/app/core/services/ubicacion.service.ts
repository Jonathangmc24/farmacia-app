import { Injectable, computed, inject, signal } from '@angular/core';
import { Geolocation, Position } from '@capacitor/geolocation';

import { Punto, distanciaMetros } from '../geo';
import { AlmacenService } from './almacen.service';

export type EstadoPermiso = 'sin-solicitar' | 'concedido' | 'denegado';

export interface Coordenadas extends Punto {
  /** Precisión en metros */
  precision: number;
  altitud: number | null;
  marcaTiempo: number;
}

interface ConfigUbicacion {
  sucursal: Punto | null;
  radioKm: number;
}

const RADIO_PREDETERMINADO_KM = 5;

/**
 * Geolocalización con Capacitor: permisos, lectura de la posición (una vez o en vivo),
 * y una función basada en ubicación: distancia a la farmacia y radio de reparto.
 */
@Injectable({ providedIn: 'root' })
export class UbicacionService {
  private readonly almacen = inject(AlmacenService);

  readonly permiso = signal<EstadoPermiso>('sin-solicitar');
  readonly posicion = signal<Coordenadas | null>(null);
  readonly error = signal<string | null>(null);
  readonly obteniendo = signal(false);
  readonly siguiendo = signal(false);

  /** Ubicación de la farmacia (sucursal) y radio de reparto, guardados en el dispositivo */
  readonly sucursal = signal<Punto | null>(null);
  readonly radioKm = signal(RADIO_PREDETERMINADO_KM);

  readonly distanciaM = computed(() => {
    const pos = this.posicion();
    const sucursal = this.sucursal();
    return pos && sucursal ? distanciaMetros(pos, sucursal) : null;
  });
  readonly dentroDelRadio = computed(() => {
    const d = this.distanciaM();
    return d === null ? null : d <= this.radioKm() * 1000;
  });

  private idSeguimiento?: string;

  constructor() {
    void this.cargarConfig();
  }

  /** Consulta el estado actual del permiso sin mostrar ningún diálogo */
  async actualizarPermiso(): Promise<void> {
    try {
      const estado = await Geolocation.checkPermissions();
      this.permiso.set(this.traducir(estado.location));
    } catch {
      // Navegador sin API de permisos: el estado se conocerá al pedir la ubicación
    }
  }

  /** Pide el permiso si hace falta y obtiene la posición actual una vez */
  async obtener(): Promise<void> {
    this.error.set(null);
    this.obteniendo.set(true);
    try {
      if (!(await this.asegurarPermiso())) {
        return;
      }
      const posicion = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
      this.permiso.set('concedido');
      this.posicion.set(this.convertir(posicion));
    } catch (error) {
      this.manejarError(error);
    } finally {
      this.obteniendo.set(false);
    }
  }

  /** Activa o detiene el seguimiento en vivo */
  async alternarSeguimiento(): Promise<void> {
    if (this.siguiendo()) {
      await this.detenerSeguimiento();
      return;
    }
    this.error.set(null);
    this.obteniendo.set(true);
    try {
      if (!(await this.asegurarPermiso())) {
        return;
      }
      this.idSeguimiento = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 15000 }, (posicion, error) => {
        if (error || !posicion) {
          this.manejarError(error);
          void this.detenerSeguimiento();
          return;
        }
        this.permiso.set('concedido');
        this.posicion.set(this.convertir(posicion));
      });
      this.siguiendo.set(true);
    } catch (error) {
      this.manejarError(error);
    } finally {
      this.obteniendo.set(false);
    }
  }

  async detenerSeguimiento(): Promise<void> {
    if (this.idSeguimiento) {
      await Geolocation.clearWatch({ id: this.idSeguimiento }).catch(() => undefined);
      this.idSeguimiento = undefined;
    }
    this.siguiendo.set(false);
  }

  /** Usa la posición actual como ubicación de la farmacia */
  async fijarSucursal(): Promise<void> {
    const pos = this.posicion();
    if (!pos) {
      return;
    }
    this.sucursal.set({ latitud: pos.latitud, longitud: pos.longitud });
    await this.guardarConfig();
  }

  async quitarSucursal(): Promise<void> {
    this.sucursal.set(null);
    await this.guardarConfig();
  }

  async cambiarRadio(valor: unknown): Promise<void> {
    const km = Number(valor);
    if (Number.isFinite(km) && km > 0 && km <= 500) {
      this.radioKm.set(km);
      await this.guardarConfig();
    }
  }

  /** true si se puede leer la ubicación; false si el usuario negó el permiso (ya queda el mensaje explicativo) */
  private async asegurarPermiso(): Promise<boolean> {
    try {
      let estado = await Geolocation.checkPermissions();
      if (estado.location === 'prompt' || estado.location === 'prompt-with-rationale') {
        estado = await Geolocation.requestPermissions({ permissions: ['location'] });
      }
      this.permiso.set(this.traducir(estado.location));
      if (estado.location === 'denied') {
        this.error.set(this.mensajeDePermisoDenegado());
        return false;
      }
    } catch (error) {
      // En el navegador no existe requestPermissions: el propio navegador pide el permiso al leer la posición.
      // Pero si el sistema tiene la ubicación apagada, el plugin nativo lo reporta aquí.
      if (this.esUbicacionApagada(error)) {
        this.manejarError(error);
        return false;
      }
    }
    return true;
  }

  private traducir(estado: string): EstadoPermiso {
    return estado === 'granted' ? 'concedido' : estado === 'denied' ? 'denegado' : 'sin-solicitar';
  }

  private convertir(p: Position): Coordenadas {
    return {
      latitud: p.coords.latitude,
      longitud: p.coords.longitude,
      precision: p.coords.accuracy,
      altitud: p.coords.altitude ?? null,
      marcaTiempo: p.timestamp,
    };
  }

  private mensajeDePermisoDenegado(): string {
    return 'Negaste el permiso de ubicación, así que la app no puede saber dónde estás. Para activarlo ve a Ajustes → Aplicaciones → Farmacia App → Permisos → Ubicación (en el navegador: el candado junto a la dirección → Ubicación → Permitir) y vuelve a intentarlo.';
  }

  private esUbicacionApagada(error: unknown): boolean {
    const texto = this.textoDe(error);
    return /not enabled|disabled|location services|servicios de ubicaci/i.test(texto);
  }

  private textoDe(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'object' && error && 'message' in error) {
      return String((error as { message: unknown }).message);
    }
    return String(error ?? '');
  }

  /** Convierte los errores del navegador o del plugin nativo en mensajes claros */
  private manejarError(error: unknown): void {
    const codigo = typeof error === 'object' && error && 'code' in error ? (error as { code: unknown }).code : undefined;
    const texto = this.textoDe(error);

    if (codigo === 1 || /denied|permission|permiso/i.test(texto)) {
      this.permiso.set('denegado');
      this.error.set(this.mensajeDePermisoDenegado());
    } else if (codigo === 3 || /timeout|timed out|expired/i.test(texto)) {
      this.error.set('Se agotó el tiempo para obtener la ubicación. Sal a un lugar abierto o activa el GPS e inténtalo de nuevo.');
    } else if (this.esUbicacionApagada(error) || codigo === 2) {
      this.error.set('La ubicación del dispositivo está apagada o no está disponible. Actívala en los ajustes del sistema e inténtalo de nuevo.');
    } else if (!window.isSecureContext) {
      this.error.set('El navegador solo permite la ubicación en páginas seguras (HTTPS o localhost). Abre la app desde localhost o instálala como app.');
    } else {
      this.error.set(`No se pudo obtener la ubicación${texto ? `: ${texto}` : '.'}`);
    }
  }

  private async cargarConfig(): Promise<void> {
    const config = await this.almacen.leer<ConfigUbicacion>('ubicacion_config');
    if (config) {
      this.sucursal.set(config.sucursal);
      this.radioKm.set(config.radioKm || RADIO_PREDETERMINADO_KM);
    }
  }

  private async guardarConfig(): Promise<void> {
    await this.almacen.guardar('ubicacion_config', { sucursal: this.sucursal(), radioKm: this.radioKm() } satisfies ConfigUbicacion);
  }
}
