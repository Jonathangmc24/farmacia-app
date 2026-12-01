import { Component, computed, inject } from '@angular/core';

import { REGLAS, Zona } from '../../core/contexto';
import { ContextoService, Simulacion } from '../../core/services/contexto.service';
import { UbicacionService } from '../../core/services/ubicacion.service';

type Real = 'real';

@Component({
  selector: 'app-contexto',
  templateUrl: './contexto.page.html',
  styleUrls: ['./contexto.page.scss'],
  standalone: false,
})
export class ContextoPage {
  protected readonly contexto = inject(ContextoService);
  protected readonly ubicacion = inject(UbicacionService);
  protected readonly reglas = REGLAS;

  protected readonly c = this.contexto.contexto;
  protected readonly d = this.contexto.decisiones;
  protected readonly simulando = computed(() => this.contexto.simulacion() !== null);

  protected readonly textoZona = computed(() => {
    const c = this.c();
    switch (c.zona) {
      case 'dentro':
        return c.distanciaM === null ? 'Dentro de la farmacia' : `Dentro de la farmacia (a ${Math.round(c.distanciaM)} m)`;
      case 'fuera':
        return c.distanciaM === null ? 'Fuera de la farmacia' : `Fuera de la farmacia (a ${Math.round(c.distanciaM)} m)`;
      case 'desconocida':
        return 'Ubicación sin verificar';
      default:
        return 'Farmacia sin ubicación definida';
    }
  });

  protected readonly horaTexto = computed(() => `${String(this.c().hora).padStart(2, '0')}:00 h`);

  protected activarSimulacion(activa: boolean): void {
    this.contexto.simular(activa ? {} : null);
  }

  /** Cambia un valor simulado; «real» vuelve a usar el valor del dispositivo */
  protected simular(campo: keyof Simulacion, valor: string | Real): void {
    const real = valor === 'real';
    let convertido: unknown = valor;
    if (campo === 'enLinea') {
      convertido = real ? null : valor === 'si';
    } else if (campo === 'zona') {
      convertido = real ? null : (valor as Zona);
    } else if (campo === 'bateria' || campo === 'hora') {
      convertido = real ? null : Number(valor);
    } else {
      convertido = real ? null : valor;
    }
    this.contexto.simular({ [campo]: convertido } as Simulacion);
  }

  protected valorSimulado(campo: keyof Simulacion): string {
    const v = this.contexto.simulacion()?.[campo];
    if (v === undefined || v === null) {
      return 'real';
    }
    return campo === 'enLinea' ? (v ? 'si' : 'no') : String(v);
  }
}
