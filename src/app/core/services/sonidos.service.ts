import { Injectable, inject } from '@angular/core';

import { AhorroService } from './ahorro.service';

/** Pon false para desactivar los gritos al teclear */
export const SONIDOS_TECLADO = true;

/** Volumen general de los gritos (0 a 1) */
const VOLUMEN = 0.5;

/** Máximo de gritos sonando a la vez, para que escribir rápido no sea un desastre */
const MAX_SIMULTANEOS = 4;

type Vocal = 'a' | 'e' | 'i' | 'o' | 'u';

/** Frecuencias de los formantes que dan el timbre de cada vocal */
const FORMANTES: Record<Vocal, [number, number, number]> = {
  a: [800, 1150, 2900],
  e: [450, 1800, 2600],
  i: [300, 2300, 3000],
  o: [500, 900, 2800],
  u: [320, 800, 2500],
};

interface Grito {
  /** Tono inicial en Hz */
  f0: number;
  /** Tono final en Hz */
  f1: number;
  /** Duración en segundos */
  dur: number;
  vocal: Vocal;
  /** Cantidad de "ronquera" (0 a 1) */
  aspereza: number;
  /** Intensidad del vibrato (0 a 1) */
  vibrato?: number;
}

const azar = (min: number, max: number): number => min + Math.random() * (max - min);

/** Gritos sintetizados con Web Audio (no necesitan archivos) cada vez que se teclea en un campo de texto */
@Injectable({ providedIn: 'root' })
export class SonidosService {
  private readonly ahorro = inject(AhorroService);
  private ctx?: AudioContext;
  private maestro?: AudioNode;
  private curva?: Float32Array<ArrayBuffer>;
  private activos = 0;
  private iniciado = false;

  iniciar(): void {
    if (!SONIDOS_TECLADO || this.iniciado) {
      return;
    }
    this.iniciado = true;
    document.addEventListener('keydown', (e) => this.alTeclear(e), true);
  }

  private alTeclear(e: KeyboardEvent): void {
    const destino = e.target as HTMLElement | null;
    const esCampo = !!destino?.closest?.('input, textarea, ion-input, ion-searchbar');
    if (!esCampo || e.repeat || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
      return;
    }
    if (this.activos >= MAX_SIMULTANEOS || this.ahorro.activo()) {
      return; // con el modo ahorro no suenan los gritos
    }

    try {
      const ctx = this.preparar();
      const t = ctx.currentTime;
      if (e.key === 'Backspace') {
        // "Nooooo" que se hunde
        this.gritar(ctx, t, { f0: azar(380, 460), f1: 150, dur: 0.65, vocal: 'o', aspereza: 0.5, vibrato: 0.6 });
      } else if (e.key === 'Enter') {
        // Grito largo y dramático
        this.gritar(ctx, t, { f0: azar(700, 850), f1: 420, dur: 1.1, vocal: 'a', aspereza: 0.8, vibrato: 1 });
      } else {
        this.gritar(ctx, t, this.variantes[Math.floor(Math.random() * this.variantes.length)]());
      }
    } catch {
      // Sin audio disponible: no pasa nada
    }
  }

  private preparar(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const compresor = this.ctx.createDynamicsCompressor();
      const volumen = this.ctx.createGain();
      volumen.gain.value = VOLUMEN;
      compresor.connect(volumen).connect(this.ctx.destination);
      this.maestro = compresor;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Distintos tipos de grito, cada uno con tono, vocal y duración al azar */
  private readonly variantes: (() => Grito)[] = [
    // Agudo, de susto
    () => ({ f0: azar(900, 1300), f1: azar(500, 700), dur: azar(0.4, 0.6), vocal: 'a', aspereza: 0.4, vibrato: 0.5 }),
    // Grave, de monstruo
    () => ({ f0: azar(170, 260), f1: azar(110, 160), dur: azar(0.5, 0.7), vocal: 'o', aspereza: 0.9, vibrato: 0.4 }),
    // "¡Ayyy!" que sube
    () => ({ f0: azar(550, 750), f1: azar(900, 1100), dur: azar(0.35, 0.5), vocal: 'e', aspereza: 0.5, vibrato: 0.7 }),
    // Grito clásico de película que cae
    () => ({ f0: azar(450, 600), f1: azar(220, 300), dur: azar(0.6, 0.8), vocal: 'a', aspereza: 0.7, vibrato: 0.8 }),
    // Chillido aterrado
    () => ({ f0: azar(1100, 1500), f1: azar(1300, 1700), dur: azar(0.3, 0.45), vocal: 'i', aspereza: 0.9, vibrato: 0.9 }),
    // "¡Uuuh!" gutural
    () => ({ f0: azar(250, 350), f1: azar(180, 240), dur: azar(0.45, 0.6), vocal: 'u', aspereza: 0.6, vibrato: 0.5 }),
  ];

  private curvaDistorsion(): Float32Array<ArrayBuffer> {
    if (!this.curva) {
      const n = 256;
      const curva = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curva[i] = Math.tanh(x * 5);
      }
      this.curva = curva;
    }
    return this.curva;
  }

  /**
   * Voz sintética: oscilador (cuerdas vocales) + ruido (aire) → distorsión (garganta rota)
   * → filtros de formantes (forma de la vocal), con vibrato y barrido de tono.
   */
  private gritar(ctx: AudioContext, t: number, g: Grito): void {
    const fin = t + g.dur;

    // Cuerdas vocales: el tono sube rápido al inicio y luego se mueve hacia el tono final
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(g.f0 * 0.75, t);
    osc.frequency.exponentialRampToValueAtTime(g.f0 * 1.15, t + 0.05);
    osc.frequency.exponentialRampToValueAtTime(g.f1, fin);

    // Vibrato (temblor de la voz)
    const lfo = ctx.createOscillator();
    const profundidad = ctx.createGain();
    lfo.frequency.value = azar(8, 14);
    profundidad.gain.value = g.f0 * 0.05 * (g.vibrato ?? 0.5);
    lfo.connect(profundidad).connect(osc.frequency);

    // Aire / ronquera
    const largo = Math.max(1, Math.floor(ctx.sampleRate * g.dur));
    const bufer = ctx.createBuffer(1, largo, ctx.sampleRate);
    const datos = bufer.getChannelData(0);
    for (let i = 0; i < largo; i++) {
      datos[i] = Math.random() * 2 - 1;
    }
    const ruido = ctx.createBufferSource();
    ruido.buffer = bufer;
    const nivelRuido = ctx.createGain();
    nivelRuido.gain.value = 0.35 * g.aspereza;

    // Mezcla + distorsión
    const mezcla = ctx.createGain();
    const distorsion = ctx.createWaveShaper();
    distorsion.curve = this.curvaDistorsion();
    osc.connect(mezcla);
    ruido.connect(nivelRuido).connect(mezcla);
    mezcla.connect(distorsion);

    // Forma de la vocal: tres filtros en paralelo
    const salida = ctx.createGain();
    const [f1, f2, f3] = FORMANTES[g.vocal];
    [
      [f1, 1],
      [f2, 0.7],
      [f3, 0.4],
    ].forEach(([frecuencia, ganancia]) => {
      const filtro = ctx.createBiquadFilter();
      const nivel = ctx.createGain();
      filtro.type = 'bandpass';
      filtro.frequency.value = frecuencia;
      filtro.Q.value = 9;
      nivel.gain.value = ganancia;
      distorsion.connect(filtro).connect(nivel).connect(salida);
    });

    // Volumen: entra rápido, se mantiene y se apaga
    salida.gain.setValueAtTime(0.0001, t);
    salida.gain.exponentialRampToValueAtTime(0.9, t + 0.03);
    salida.gain.setValueAtTime(0.9, t + g.dur * 0.6);
    salida.gain.exponentialRampToValueAtTime(0.0001, fin);
    salida.connect(this.maestro ?? ctx.destination);

    this.activos++;
    osc.onended = () => (this.activos = Math.max(0, this.activos - 1));
    osc.start(t);
    lfo.start(t);
    ruido.start(t);
    osc.stop(fin + 0.02);
    lfo.stop(fin + 0.02);
    ruido.stop(fin + 0.02);
  }
}
