import { Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

import { registrarIconos } from './core/iconos';
import { MENU } from './core/menu';
import { ApiService } from './core/services/api.service';
import { AuthService } from './core/services/auth.service';
import { ConexionService } from './core/services/conexion.service';
import { SesionService } from './core/services/sesion.service';
import { SincronizacionService } from './core/services/sincronizacion.service';
import { SonidosService } from './core/services/sonidos.service';
import { VideoService } from './core/services/video.service';
import { UNA_VEZ_POR_SESION, VIDEO_INTRO, VIDEOS_SECCION } from './core/videos';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  protected readonly sesion = inject(SesionService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly videos = inject(VideoService);
  private readonly sonidos = inject(SonidosService);
  protected readonly api = inject(ApiService);
  protected readonly conexion = inject(ConexionService);
  protected readonly sync = inject(SincronizacionService);

  /** El aviso "Guardando..." aparece solo si la escritura tarda más de 300 ms (para no parpadear) */
  protected readonly mostrarGuardando = signal(false);

  /** Texto de la franja de estado de conexión */
  protected readonly textoEstado = computed(() => {
    const pendientes = this.sync.pendientes().length;
    const cambios = pendientes === 1 ? '1 cambio pendiente' : `${pendientes} cambios pendientes`;
    if (this.sync.sincronizando()) {
      return 'Sincronizando cambios…';
    }
    if (this.conexion.sinConexion()) {
      return `${this.conexion.motivo()} · Se muestran los datos guardados${pendientes ? ` · ${cambios}` : ''}`;
    }
    return `${cambios} por enviar`;
  });
  private ultimaRuta: string | null = null;
  private readonly vistos = new Set<string>();

  /** Opciones del menú lateral permitidas para el puesto del usuario */
  protected readonly opciones = computed(() =>
    this.sesion.usuario() ? MENU.filter((opcion) => !opcion.recurso || this.sesion.puede(opcion.recurso)) : [],
  );

  constructor() {
    registrarIconos();

    let temporizador: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const escribiendo = this.api.guardando() > 0;
      clearTimeout(temporizador);
      if (escribiendo) {
        temporizador = setTimeout(() => this.mostrarGuardando.set(true), 300);
      } else {
        this.mostrarGuardando.set(false);
      }
    });
    this.sonidos.iniciar();
    // Actualiza puesto y permisos por si un administrador los cambió desde el último inicio de sesión
    this.auth.refrescarPerfil().catch(() => undefined);

    // Video de bienvenida: se reproduce antes de mostrar el inicio de sesión
    void this.videos.reproducir(VIDEO_INTRO);

    // Video de cada opción al entrar a ella
    this.router.events.subscribe((evento) => {
      if (!(evento instanceof NavigationEnd)) {
        return;
      }
      const ruta = evento.urlAfterRedirects.split('?')[0];
      const cambio = ruta !== this.ultimaRuta;
      const primera = this.ultimaRuta === null;
      this.ultimaRuta = ruta;

      const archivo = VIDEOS_SECCION[ruta];
      if (!archivo || !cambio || primera || (UNA_VEZ_POR_SESION && this.vistos.has(ruta))) {
        return;
      }
      this.vistos.add(ruta);
      void this.videos.reproducir(archivo);
    });
  }

  protected async cerrarSesion(): Promise<void> {
    await this.auth.cerrarSesion();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
