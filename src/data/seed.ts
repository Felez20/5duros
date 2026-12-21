/** Conceptos iniciales propios (no copiados del libro); se pueden cambiar en Ajustes. */
import type { ConceptScope } from './db';

export const CONCEPTOS_INICIALES: Record<ConceptScope, string[]> = {
  supervivencia: ['Alimentación', 'Transporte', 'Farmacia', 'Higiene', 'Ropa'],
  ocio: ['Bares', 'Restaurantes', 'Caprichos', 'Salidas'],
  cultura: ['Libros', 'Música y cine', 'Espectáculos', 'Formación'],
  extras: ['Regalos', 'Hogar', 'Reparaciones', 'Imprevistos'],
  fijo: ['Alquiler o hipoteca', 'Luz', 'Agua', 'Gas', 'Teléfono e Internet', 'Seguros', 'Suscripciones', 'Créditos y deudas'],
};
