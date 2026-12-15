/** Telefone com DDD ??? d??gitos com DDI 55 para o wa.me; null se n??o for um n??mero v??lido. */
export function telefoneWhatsApp(telefone: string): string | null {
  const digitos = telefone.replace(/\D/g, '')
  if (/^[1-9]\d{9,10}$/.test(digitos)) return `55${digitos}`
  if (/^55[1-9]\d{9,10}$/.test(digitos)) return digitos
  return null
}
