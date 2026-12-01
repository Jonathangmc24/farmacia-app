import type { AjusteVerde } from './chroma';

/**
 * Videos de la app. Coloca los archivos en  src/assets/videos/  y ajusta aquí los nombres.
 * Si un archivo no existe o no se puede reproducir, la app lo omite y continúa normal.
 */
export const RUTA_VIDEOS = 'assets/videos/';

/** Video que se reproduce al abrir la app, antes del inicio de sesión */
export const VIDEO_INTRO = 'intro.mp4';

/** Video que se reproduce al entrar a cada opción del menú (clave = ruta) */
export const VIDEOS_SECCION: Record<string, string> = {
  '/inicio': 'inicio.mp4',
  '/ventas': 'ventas.mp4',
  '/cotizaciones': 'cotizaciones.mp4',
  '/clientes': 'clientes.mp4',
  '/medicamentos': 'medicamentos.mp4',
  '/proveedores': 'proveedores.mp4',
  '/finanzas': 'finanzas.mp4',
  '/usuarios': 'usuarios.mp4',
  '/roles': 'roles.mp4',
};

/** true: cada video se muestra una sola vez por apertura de la app; false: cada vez que se entra a la opción */
export const UNA_VEZ_POR_SESION = false;

/** true: fondo con luces de colores, emojis flotantes y video que baila. false: video sencillo a pantalla completa */
export const EFECTOS_CRINGE = true;

/**
 * true: la app detecta sola los videos grabados sobre pantalla verde (mirando el color de las orillas)
 * y les quita el fondo; los demás videos se ven normales. No necesitas hacer nada.
 */
export const PANTALLA_VERDE_AUTOMATICA = true;

/**
 * Ajustes opcionales por video (la clave es el nombre del archivo). Solo úsalo si un video se ve mal:
 *
 *   'ventas.mp4': { similitud: 55, suavidad: 30 },     // si queda verde en el fondo, sube "similitud"
 *   'roles.mp4': { color: [0, 0, 255] },               // pantalla azul (se quita aunque no sea verde)
 *   'inicio.mp4': {},                                  // fuerza quitar el fondo con ajustes automáticos
 */
export const PANTALLA_VERDE: Record<string, AjusteVerde> = {};

/** Efectos extra para un video: texto gigante, lluvia de emojis, emojis orbitando, cinta de texto y confeti */
export interface ExtrasVideo {
  /** Texto que se muestra arriba (letra por letra, bailando) y en una cinta que se desplaza abajo */
  texto?: string;
  /** Emojis que llueven y giran alrededor del video */
  emojis?: string[];
}

/** Extras por video (la clave es el nombre del archivo). Cambia el texto o los emojis aquí */
export const EXTRAS_VIDEO: Record<string, ExtrasVideo> = {
  'intro.mp4': { texto: 'UNIPOLITOS', emojis: ['🍆', '🍑'] },
};
