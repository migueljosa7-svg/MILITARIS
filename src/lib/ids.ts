/** Identificador local. No usa crypto.randomUUID porque exige HTTPS (falla al probar en red local). */
export function nuevoId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
