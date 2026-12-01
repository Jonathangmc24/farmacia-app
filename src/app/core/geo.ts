export interface Punto {
  latitud: number;
  longitud: number;
}

const RADIO_TIERRA_M = 6371000;
const aRadianes = (grados: number): number => (grados * Math.PI) / 180;

/** Distancia en metros entre dos puntos de la Tierra (fórmula de Haversine) */
export function distanciaMetros(a: Punto, b: Punto): number {
  const dLat = aRadianes(b.latitud - a.latitud);
  const dLon = aRadianes(b.longitud - a.longitud);
  const h =
    Math.pow(Math.sin(dLat / 2), 2) +
    Math.cos(aRadianes(a.latitud)) * Math.cos(aRadianes(b.latitud)) * Math.pow(Math.sin(dLon / 2), 2);
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatearDistancia(metros: number): string {
  return metros < 1000 ? `${Math.round(metros)} m` : `${(metros / 1000).toFixed(2)} km`;
}
