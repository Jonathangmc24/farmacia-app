import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';

import { VideoService } from '../../core/services/video.service';
import { AhorroService } from '../../core/services/ahorro.service';
import { ColorRgb, detectarFondo, esVerde, quitarVerde } from '../../core/chroma';
import { EFECTOS_CRINGE, EXTRAS_VIDEO, PANTALLA_VERDE, PANTALLA_VERDE_AUTOMATICA } from '../../core/videos';

interface Luz {
  x: number;
  y: number;
  tono: number;
  tam: number;
  seg: number;
}

interface EmojiFlotante {
  e: string;
  x: number;
  seg: number;
  retraso: number;
  /** Tamaño en vmin (si no se indica, se usa el predeterminado) */
  tam?: number;
  /** true: cae desde arriba; false: sube desde abajo */
  cae?: boolean;
}

/** Efectos extra ya calculados para un video (ver EXTRAS_VIDEO) */
interface Vista {
  texto: string;
  letras: string[];
  cinta: string;
  emojis: EmojiFlotante[];
  orbita: { e: string; ang: number }[];
  confeti: { x: number; seg: number; retraso: number; tono: number }[];
}

@Component({
  selector: 'app-video-intro',
  templateUrl: 'video-intro.component.html',
  styleUrls: ['video-intro.component.scss'],
  standalone: false,
})
export class VideoIntroComponent {
  protected readonly videos = inject(VideoService);
  protected readonly silenciado = signal(false);
  private readonly ahorro = inject(AhorroService);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Los efectos se apagan con el modo ahorro de batería */
  protected readonly cringe = computed(() => EFECTOS_CRINGE && !this.ahorro.activo());

  /** Luces de colores que flotan por el fondo (posiciones fijas, movimiento lento y suave) */
  protected readonly luces: Luz[] = [
    { x: 5, y: 10, tono: 320, tam: 45, seg: 7 },
    { x: 60, y: 0, tono: 190, tam: 40, seg: 9 },
    { x: 80, y: 55, tono: 55, tam: 50, seg: 8 },
    { x: 20, y: 65, tono: 130, tam: 42, seg: 10 },
    { x: 45, y: 30, tono: 275, tam: 38, seg: 6 },
    { x: 90, y: 5, tono: 15, tam: 36, seg: 11 },
    { x: 0, y: 85, tono: 215, tam: 40, seg: 7.5 },
    { x: 65, y: 85, tono: 340, tam: 44, seg: 9.5 },
  ];

  protected readonly emojis: EmojiFlotante[] = ['✨', '💊', '🎉', '💉', '🌈', '🔥', '💃', '🪩', '⭐', '🧪'].map((e, i) => ({
    e,
    x: 4 + i * 10,
    seg: 5 + (i % 4) * 1.5,
    retraso: -i * 0.9,
  }));

  private readonly vistas = new Map<string, Vista>();

  /** Efectos extra del video en reproducción (undefined = ninguno) */
  protected vista(src: string): Vista | undefined {
    const archivo = src.split('/').pop() ?? '';
    const extras = EXTRAS_VIDEO[archivo];
    if (!extras) {
      return undefined;
    }
    let v = this.vistas.get(archivo);
    if (!v) {
      const texto = extras.texto ?? '';
      const lista = extras.emojis?.length ? extras.emojis : ['✨'];
      v = {
        texto,
        letras: [...texto],
        // El texto se repite muchas veces; la animación recorre exactamente la mitad para que el ciclo no se note
        cinta: `${texto} ${lista.join('')}   `.repeat(12),
        emojis: Array.from({ length: 16 }, (_, i) => ({
          e: lista[i % lista.length],
          x: 3 + ((i * 6.1) % 92),
          seg: 4.5 + (i % 5) * 1.2,
          retraso: -i * 0.8,
          tam: 7 + (i % 4) * 2.5,
          cae: i % 2 === 0,
        })),
        orbita: Array.from({ length: 8 }, (_, i) => ({ e: lista[i % lista.length], ang: i * 45 })),
        confeti: Array.from({ length: 24 }, (_, i) => ({
          x: (i * 4.3) % 100,
          seg: 4 + (i % 6),
          retraso: -(i % 8) * 0.7,
          tono: (i * 47) % 360,
        })),
      };
      this.vistas.set(archivo, v);
    }
    return v;
  }

  /** true cuando el video en reproducción es de pantalla verde y se muestra sin fondo */
  protected readonly sinFondo = signal(false);
  private analizado?: HTMLVideoElement;

  /**
   * Revisa el color de las orillas del video: si es una pantalla verde (o el video está en PANTALLA_VERDE),
   * lo dibuja en un canvas cuadro por cuadro quitándole el fondo. El audio sigue saliendo del video.
   */
  protected analizar(video: HTMLVideoElement, src: string): void {
    if (this.analizado === video) {
      return; // "playing" también se dispara al reanudar: solo se analiza una vez
    }
    this.analizado = video;
    this.sinFondo.set(false);
    if (this.ahorro.activo()) {
      return; // modo ahorro: el quitafondo gasta procesador, se muestra el video normal
    }

    const lienzo = video.parentElement?.querySelector('canvas');
    const ctx = lienzo?.getContext('2d', { willReadFrequently: true });
    if (!lienzo || !ctx || !video.videoWidth) {
      return;
    }
    const ajuste = PANTALLA_VERDE[src.split('/').pop() ?? ''];
    lienzo.width = video.videoWidth;
    lienzo.height = video.videoHeight;

    let fondo: ColorRgb | null = ajuste?.color ?? null;
    if (!fondo) {
      ctx.drawImage(video, 0, 0, lienzo.width, lienzo.height);
      fondo = detectarFondo(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height);
      if (!ajuste && !(PANTALLA_VERDE_AUTOMATICA && esVerde(fondo))) {
        return; // video normal, sin pantalla verde
      }
    }

    this.sinFondo.set(true);
    const color = fondo;
    const dibujar = (): void => {
      if (!video.isConnected) {
        return; // el video se cerró: se detiene el ciclo
      }
      if (!video.paused && !video.ended && video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, lienzo.width, lienzo.height);
        const cuadro = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
        quitarVerde(cuadro.data, color, ajuste ?? {});
        ctx.putImageData(cuadro, 0, 0);
      }
      if ('requestVideoFrameCallback' in video) {
        video.requestVideoFrameCallback(dibujar);
      } else {
        requestAnimationFrame(dibujar);
      }
    };
    dibujar();
  }

  /** Intenta reproducir con sonido; si el navegador lo bloquea, reproduce sin sonido */
  protected async arrancar(video: HTMLVideoElement): Promise<void> {
    video.muted = false;
    this.silenciado.set(false);
    try {
      await video.play();
    } catch {
      video.muted = true;
      this.silenciado.set(true);
      try {
        await video.play();
      } catch {
        // El video no se puede reproducir: el tiempo límite del servicio lo cierra
      }
    }
  }

  protected alternarSonido(video: HTMLVideoElement): void {
    video.muted = !video.muted;
    this.silenciado.set(video.muted);
  }

  /** Tocar el video en cualquier parte (menos en los botones) activa el sonido si estaba silenciado */
  @HostListener('click', ['$event'])
  protected tocarFondo(evento: Event): void {
    if ((evento.target as HTMLElement | null)?.closest('.controles')) {
      return;
    }
    const video = this.elemento.nativeElement.querySelector('video');
    if (video?.muted) {
      this.alternarSonido(video);
    }
  }

  protected cerrar(): void {
    this.silenciado.set(false);
    this.sinFondo.set(false);
    this.analizado = undefined;
    this.videos.cerrar();
  }
}
