import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

const PREFIJO = 'farmacia:';

/**
 * Persistencia local (Capacitor Preferences): guarda datos en el dispositivo para que no desaparezcan
 * al cerrar la app. En el navegador usa localStorage; en Android/iOS usa el almacenamiento nativo.
 */
@Injectable({ providedIn: 'root' })
export class AlmacenService {
  async guardar(clave: string, valor: unknown): Promise<void> {
    await Preferences.set({ key: PREFIJO + clave, value: JSON.stringify(valor) });
  }

  async leer<T>(clave: string): Promise<T | null> {
    const { value } = await Preferences.get({ key: PREFIJO + clave });
    if (value === null) {
      return null;
    }
    try {
      return JSON.parse(value) as T;
    } catch {
      return null; // dato dañado: se ignora
    }
  }

  async borrar(clave: string): Promise<void> {
    await Preferences.remove({ key: PREFIJO + clave });
  }

  /** Borra todas las claves que empiecen con el prefijo indicado (p. ej. "cache:") */
  async borrarPrefijo(prefijo: string): Promise<void> {
    const { keys } = await Preferences.keys();
    await Promise.all(keys.filter((k) => k.startsWith(PREFIJO + prefijo)).map((key) => Preferences.remove({ key })));
  }
}
