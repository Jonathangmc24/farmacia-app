import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { ContextoService } from '../services/contexto.service';
import { UiService } from '../services/ui.service';

/**
 * Regla R1: solo se puede abrir «Nueva venta» dentro de la zona de la farmacia y con conexión
 * (el administrador está exento). Si la zona no se ha podido verificar, intenta leer la ubicación una vez.
 */
export const reglaVentasGuard: CanActivateFn = async () => {
  const contexto = inject(ContextoService);
  const router = inject(Router);
  const ui = inject(UiService);

  if (contexto.reglasActivas() && contexto.simulacion() === null && contexto.contexto().zona === 'desconocida') {
    await contexto.actualizarUbicacion();
  }
  const decision = contexto.ventas();
  if (decision.permitido) {
    return true;
  }
  void ui.aviso(decision.motivo, 'warning');
  return router.parseUrl('/ventas');
};
