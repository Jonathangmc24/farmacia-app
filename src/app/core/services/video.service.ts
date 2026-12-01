import { Injectable, signal } from '@angular/core';

import { RUTA_VIDEOS } from '../videos';

/** Segundos que se espera a que un video empiece; si no arranca, se cierra para no bloquear la app */
const ESPERA_INICIO_MS = 8000;

/** Controla el video a pantalla completa que se muestra encima de la app */
@Injectable({ providedIn: 'root' })
export class VideoService {
  /** Ruta del video en reproducción (null = ninguno) */
  readonly actual = signal<string | null>(null);
  private terminar?: () => void;
  private temporizador?: ReturnType<typeof setTimeout>;

  /** Reproduce un video de assets/videos y se resuelve cuando termina, se omite o falla */
  reproducir(archivo: string): Promise<void> {
    this.cerrar();
    this.actual.set(RUTA_VIDEOS + archivo);
    this.temporizador = setTimeout(() => this.cerrar(), ESPERA_INICIO_MS);
    return new Promise((resolver) => (this.terminar = resolver));
  }

  /** El video ya empezó: se cancela el tiempo límite */
  iniciado(): void {
    clearTimeout(this.temporizador);
  }

  cerrar(): void {
    clearTimeout(this.temporizador);
    this.actual.set(null);
    this.terminar?.();
    this.terminar = undefined;
  }
}
