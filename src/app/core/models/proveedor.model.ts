export interface Proveedor {
  /** true: creado o modificado sin conexión y aún sin sincronizar */
  pendiente?: boolean;
  id_proveedor: number;
  nombre: string;
  direccion: string;
}

export type ProveedorGuardar = Omit<Proveedor, 'id_proveedor'>;
