/**
 * Motor de reglas de contexto (funciones puras, sin dependencias de Angular, para poder probarlas fácilmente).
 *
 * Variables de contexto:  conexión · zona (ubicación respecto a la farmacia) · batería · hora · rol del usuario
 * Reglas de decisión:
 *   R1  Ventas solo dentro de la zona de la farmacia y con conexión (el administrador está exento)
 *   R2  Batería baja y sin cargar → modo ahorro (apaga efectos, quitafondo y sonidos)
 *   R3  Hora nocturna → tema oscuro; de día → tema claro
 *   R4  Dentro de la zona de la farmacia y con conexión → sincronizar al llegar
 */

export const BATERIA_BAJA = 20;
export const HORA_INICIO_NOCHE = 19;
export const HORA_FIN_NOCHE = 7;
export const RADIO_ZONA_PREDETERMINADO_M = 200;
/** Una lectura de ubicación más vieja que esto ya no sirve para decidir (10 minutos) */
export const VIGENCIA_UBICACION_MS = 10 * 60 * 1000;

export type Zona = 'dentro' | 'fuera' | 'desconocida' | 'sin-configurar';

export interface Contexto {
  enLinea: boolean;
  zona: Zona;
  distanciaM: number | null;
  radioZonaM: number;
  bateria: number | null;
  cargando: boolean | null;
  /** Hora local, 0 a 23 */
  hora: number;
  rol: string | null;
}

export interface Decisiones {
  r1Ventas: { permitido: boolean; motivo: string };
  r2Ahorro: { activo: boolean; motivo: string };
  r3Tema: { tema: 'oscuro' | 'claro'; motivo: string };
  r4Llegada: { sincronizar: boolean; motivo: string };
}

export interface ReglaInfo {
  id: 'R1' | 'R2' | 'R3' | 'R4';
  nombre: string;
  condicion: string;
  efecto: string;
}

export const REGLAS: ReglaInfo[] = [
  {
    id: 'R1',
    nombre: 'Ventas en la farmacia',
    condicion: 'Zona = dentro de la farmacia Y hay conexión (el Administrador está exento)',
    efecto: 'Se habilita «Nueva venta»; si no, se bloquea y se explica el motivo',
  },
  {
    id: 'R2',
    nombre: 'Ahorro de batería',
    condicion: `Batería ≤ ${BATERIA_BAJA} % Y no está cargando`,
    efecto: 'Se apagan los efectos visuales, el quitafondo de video y los sonidos',
  },
  {
    id: 'R3',
    nombre: 'Tema según la hora',
    condicion: `Hora entre las ${HORA_INICIO_NOCHE}:00 y las ${String(HORA_FIN_NOCHE).padStart(2, '0')}:00`,
    efecto: 'Tema oscuro; de día, tema claro',
  },
  {
    id: 'R4',
    nombre: 'Sincronizar al llegar',
    condicion: 'Zona = dentro de la farmacia Y hay conexión',
    efecto: 'Se envían los cambios pendientes y se actualizan los datos',
  },
];

export const esDeNoche = (hora: number): boolean => hora >= HORA_INICIO_NOCHE || hora < HORA_FIN_NOCHE;

export const bateriaBaja = (nivel: number | null, cargando: boolean | null): boolean =>
  nivel !== null && nivel <= BATERIA_BAJA && cargando !== true;

/** Zona del usuario respecto a la farmacia */
export function calcularZona(
  farmaciaDefinida: boolean,
  ubicacionVigente: boolean,
  distanciaM: number | null,
  radioZonaM: number,
): Zona {
  if (!farmaciaDefinida) {
    return 'sin-configurar';
  }
  if (!ubicacionVigente || distanciaM === null) {
    return 'desconocida';
  }
  return distanciaM <= radioZonaM ? 'dentro' : 'fuera';
}

function decidirVentas(c: Contexto): Decisiones['r1Ventas'] {
  if (c.rol === 'Administrador') {
    return { permitido: true, motivo: 'El administrador puede registrar ventas desde cualquier lugar.' };
  }
  if (!c.enLinea) {
    return { permitido: false, motivo: 'Sin conexión: las ventas necesitan comunicarse con el servidor para validar el stock.' };
  }
  switch (c.zona) {
    case 'sin-configurar':
      return { permitido: true, motivo: 'Aún no se definió la ubicación de la farmacia, por lo que no se aplica la restricción de zona.' };
    case 'desconocida':
      return { permitido: false, motivo: 'No se pudo verificar tu ubicación. Actívala y actualiza el contexto para registrar ventas.' };
    case 'fuera': {
      const distancia = c.distanciaM === null ? '' : ` (a ${Math.round(c.distanciaM)} m)`;
      return { permitido: false, motivo: `Estás fuera de la zona de la farmacia${distancia}. Las ventas solo se registran dentro (radio de ${c.radioZonaM} m).` };
    }
    default:
      return { permitido: true, motivo: 'Estás dentro de la zona de la farmacia y hay conexión.' };
  }
}

/** Aplica las cuatro reglas al contexto y devuelve las decisiones */
export function decidir(c: Contexto): Decisiones {
  const ahorro = bateriaBaja(c.bateria, c.cargando);
  const noche = esDeNoche(c.hora);
  const llegada = c.zona === 'dentro' && c.enLinea;
  return {
    r1Ventas: decidirVentas(c),
    r2Ahorro: {
      activo: ahorro,
      motivo: ahorro
        ? `Batería al ${c.bateria} % y sin cargar: se activa el modo ahorro.`
        : c.bateria === null
          ? 'El dispositivo no informa la batería: no se activa el ahorro.'
          : c.cargando === true
            ? 'El dispositivo está cargando: no se necesita ahorrar.'
            : `Batería al ${c.bateria} %: suficiente.`,
    },
    r3Tema: {
      tema: noche ? 'oscuro' : 'claro',
      motivo: noche ? `Son las ${c.hora}:00 h (de noche): tema oscuro.` : `Son las ${c.hora}:00 h (de día): tema claro.`,
    },
    r4Llegada: {
      sincronizar: llegada,
      motivo: llegada
        ? 'Estás en la farmacia y hay conexión: se sincroniza al llegar.'
        : 'Se sincroniza al llegar a la farmacia con conexión.',
    },
  };
}
