import { Injectable, computed, signal } from '@angular/core';

import { environment } from '../../../environments/environment';

/** Cada cuántos milisegundos se vuelve a comprobar el servidor mientras no hay conexión */
const INTERVALO_COMPROBACION_MS = 8000;

/**
 * Estado de la conexión: combina el estado de la red del dispositivo (online/offline del sistema)
 * con la disponibilidad real del servidor (Apache + MySQL), que puede caerse aunque haya Internet.
 */
@Injectable({ providedIn: 'root' })
export class ConexionService {
  private readonly red = signal(navigator.onLine);
  private readonly servidor = signal(true);
  private temporizador?: ReturnType<typeof setInterval>;

  /** true: hay red y el servidor responde */
  readonly enLinea = computed(() => this.red() && this.servidor());
  readonly sinConexion = computed(() => !this.enLinea());
  /** Motivo legible para mostrar al usuario */
  readonly motivo = computed(() =>
    !this.red() ? 'Sin conexión a Internet' : !this.servidor() ? 'No se puede contactar al servidor' : '',
  );
  /** true cuando lo que se está viendo viene de la copia guardada en el dispositivo */
  readonly mostrandoDatosLocales = signal(false);

  constructor() {
    window.addEventListener('online', () => {
      this.red.set(true);
      void this.comprobar();
    });
    window.addEventListener('offline', () => this.red.set(false));
    if (navigator.onLine) {
      void this.comprobar();
    }
  }

  /** Lo llama ApiService: se conoce el resultado de una petición real */
  reportarServidor(disponible: boolean): void {
    this.servidor.set(disponible);
    if (disponible) {
      this.mostrandoDatosLocales.set(false);
    }
    this.programarComprobacion();
  }

  /** Pregunta a ping.php si el servidor y la base de datos responden */
  async comprobar(): Promise<boolean> {
    let disponible = false;
    if (navigator.onLine) {
      try {
        const respuesta = await fetch(`${environment.apiUrl}/ping.php`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(4000),
        });
        // Cualquier respuesta por debajo de 500 significa que Apache contesta (404 = ping.php aún no copiado)
        disponible = respuesta.status < 500;
      } catch {
        disponible = false;
      }
    }
    this.red.set(navigator.onLine);
    this.reportarServidor(disponible);
    return disponible;
  }

  /** Mientras no haya conexión se reintenta solo; al volver, se detiene */
  private programarComprobacion(): void {
    if (this.sinConexion() && !this.temporizador) {
      this.temporizador = setInterval(() => void this.comprobar(), INTERVALO_COMPROBACION_MS);
    } else if (this.enLinea() && this.temporizador) {
      clearInterval(this.temporizador);
      this.temporizador = undefined;
    }
  }
}
