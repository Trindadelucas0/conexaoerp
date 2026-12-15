export const RECEBER_PAGAMENTO_EM_DESENVOLVIMENTO = false

export const CHAVE_AVISO = 'receber-pagamento-aviso'

export const TITULO_CARD_DESENVOLVIMENTO = 'Em desenvolvimento'

export const TEXTO_CARD_DESENVOLVIMENTO = [
  'Esta tela ainda est?? em desenvolvimento.',
  'Confirmar pagamento n??o grava daqui.',
] as const

export const FORMAS_PAGAMENTO_UI = [
  { valor: 'dinheiro', rotulo: 'Dinheiro' },
  { valor: 'pix', rotulo: 'Pix' },
  { valor: 'cartao_credito', rotulo: 'Cart??o de cr??dito' },
  { valor: 'cartao_debito', rotulo: 'Cart??o de d??bito' },
  { valor: 'boleto', rotulo: 'Boleto' },
] as const

export const FORMAS_TOTEM_UI = FORMAS_PAGAMENTO_UI.filter((f) => f.valor !== 'dinheiro')

export type FormaPagamentoUi = (typeof FORMAS_PAGAMENTO_UI)[number]['valor']

/** Cr??dito do cliente (devolu????o): s?? como parte do pagamento, no caixa. */
export const FORMA_CREDITO_CLIENTE = 'credito_cliente'
export const ROTULO_CREDITO_CLIENTE = 'Cr??dito do cliente'
export type FormaParteUi = FormaPagamentoUi | typeof FORMA_CREDITO_CLIENTE

export function rotuloFormaPagamento(forma: string | null | undefined) {
  if (!forma) return '???'
  // Pagamento dividido: "dinheiro+cartao_credito" ??? "Dinheiro + Cart??o de cr??dito".
  return forma
    .split('+')
    .map((f) => (f === FORMA_CREDITO_CLIENTE ? ROTULO_CREDITO_CLIENTE : FORMAS_PAGAMENTO_UI.find((item) => item.valor === f)?.rotulo ?? f))
    .join(' + ')
}

export function fraseSeparacoes(numeros: number[]) {
  if (numeros.length === 0) return 'Pagamento confirmado.'
  if (numeros.length === 1) {
    return `Pagamento confirmado. Separa????o ${numeros[0]} est?? em Separa????o de pedidos.`
  }
  const ultimo = numeros[numeros.length - 1]
  const inicio = numeros.slice(0, -1).join(', ')
  return `Pagamento confirmado. Separa????es ${inicio} e ${ultimo} est??o em Separa????o de pedidos.`
}
