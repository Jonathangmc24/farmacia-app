import { Component, computed, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { formatearDistancia } from '../../core/geo';
import { ConexionService } from '../../core/services/conexion.service';
import { UbicacionService } from '../../core/services/ubicacion.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-ubicacion',
  templateUrl: './ubicacion.page.html',
  styleUrls: ['./ubicacion.page.scss'],
  standalone: false,
})
export class UbicacionPage {
  protected readonly ubicacion = inject(UbicacionService);
  protected readonly conexion = inject(ConexionService);
  private readonly ui = inject(UiService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly textoPermiso = computed(() => {
    switch (this.ubicacion.permiso()) {
      case 'concedido':
        return 'Permiso concedido';
      case 'denegado':
        return 'Permiso denegado';
      default:
        return 'Permiso sin solicitar';
    }
  });
  protected readonly colorPermiso = computed(() =>
    this.ubicacion.permiso() === 'concedido' ? 'success' : this.ubicacion.permiso() === 'denegado' ? 'danger' : 'medium',
  );

  protected readonly distanciaTexto = computed(() => {
    const d = this.ubicacion.distanciaM();
    return d === null ? '' : formatearDistancia(d);
  });

  protected readonly enlaceMapas = computed(() => {
    const pos = this.ubicacion.posicion();
    return pos ? `https://www.google.com/maps?q=${pos.latitud},${pos.longitud}` : '';
  });

  /** Mapa de OpenStreetMap incrustado (solo con conexión); la URL se arma únicamente con números */
  protected readonly mapaUrl = computed<SafeResourceUrl | null>(() => {
    const pos = this.ubicacion.posicion();
    if (!pos) {
      return null;
    }
    const d = 0.004;
    const url = `https://www.openstreetmap.org/export/embed.html?bbox=${pos.longitud - d},${pos.latitud - d * 0.6},${pos.longitud + d},${pos.latitud + d * 0.6}&layer=mapnik&marker=${pos.latitud},${pos.longitud}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  protected ionViewWillEnter(): void {
    void this.ubicacion.actualizarPermiso();
  }

  /** El seguimiento en vivo gasta batería: se detiene al salir de la pantalla */
  protected ionViewWillLeave(): void {
    void this.ubicacion.detenerSeguimiento();
  }

  protected async copiar(): Promise<void> {
    const pos = this.ubicacion.posicion();
    if (!pos) {
      return;
    }
    try {
      await navigator.clipboard.writeText(`${pos.latitud}, ${pos.longitud}`);
      void this.ui.aviso('Coordenadas copiadas.');
    } catch {
      void this.ui.aviso('No se pudo copiar. Selecciona y copia las coordenadas manualmente.', 'warning');
    }
  }
}
