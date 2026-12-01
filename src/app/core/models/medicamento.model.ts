export type EstadoCaducidad = 'vigente' | 'por_vencer' | 'vencido';

export interface Medicamento {
  /** true: creado o modificado sin conexión y aún sin sincronizar */
  pendiente?: boolean;
  id_medicamento: number;
  nombre: string;
  lote: string;
  fecha_caducidad: string;
  /** Calculado por la API: vigente | por_vencer (≤30 días) | vencido */
  estado_caducidad: EstadoCaducidad;
  requiere_receta: boolean;
  stock: number;
  id_proveedor: number;
  /** Nombre del proveedor */
  proveedor: string;
  /** Solo lo reciben los puestos que pueden registrar medicamentos */
  precio_compra?: number;
  precio_venta: number;
}

export interface MedicamentoGuardar {
  nombre: string;
  lote: string;
  fecha_caducidad: string;
  requiere_receta: boolean;
  id_proveedor: number;
  stock: number;
  precio_compra: number;
  precio_venta: number;
}
