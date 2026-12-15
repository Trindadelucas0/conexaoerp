/**
 * Utilit??rios para detectar altera????es em formul??rios de cadastro.
 */

export function clonarFormulario<T>(obj: T): T {
  return structuredClone(obj)
}

export function formularioFoiAlterado<T>(atual: T, inicial: T): boolean {
  return JSON.stringify(atual) !== JSON.stringify(inicial)
}
