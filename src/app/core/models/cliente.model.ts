export interface Cliente {
  /** true: creado o modificado sin conexión y aún sin sincronizar */
  pendiente?: boolean;
  id_cliente: number;
  nombre: string;
  apellido: string;
  domicilio: string;
  telefono: string;
}

export type ClienteGuardar = Omit<Cliente, 'id_cliente'>;
