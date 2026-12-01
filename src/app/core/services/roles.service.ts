import { Injectable } from '@angular/core';

import { Rol, RolGuardar } from '../models/rol.model';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class RolesService extends CrudService<Rol, RolGuardar> {
  protected readonly archivo = 'roles.php';
  protected readonly campoId = 'id_rol';
  protected override readonly escrituraSinConexion = false;
}
