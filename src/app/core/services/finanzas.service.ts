import { Injectable, inject } from '@angular/core';

import { ResumenFinanzas } from '../models/finanzas.model';
import { ApiService } from './api.service';
import { CacheService } from './cache.service';

@Injectable({ providedIn: 'root' })
export class FinanzasService {
  private readonly api = inject(ApiService);
  private readonly cache = inject(CacheService);

  resumen(): Promise<ResumenFinanzas> {
    return this.cache.conCache('finanzas.php', () => this.api.get<ResumenFinanzas>('finanzas.php'));
  }
}
