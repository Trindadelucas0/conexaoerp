/**
 * Log??stica da venda ??? regras puras, usadas pelas telas e pela API local.
 *
 *  1. Vendedor fecha o pedido ??? reserva o estoque dispon??vel (o f??sico n??o mexe).
 *  2. Cliente paga no caixa ??? a venda entra na log??stica:
 *       - no ato: gera a separa????o na hora;
 *       - retirar depois / encomenda: a separa????o sai quando o cliente se identifica no totem;
 *       - entrega: entra na lista de entregas e a separa????o sai no dia agendado.
 *  3. A separa????o vai sozinha para um colaborador livre com a fun????o "Separa????o" no cargo.
 *     Quem separa bipa o endere??o e depois o produto.
 *  4. O estoque f??sico s?? sai quando a mercadoria sai: entregue ao cliente no balc??o
 *     ou saiu para entrega.
 */

export type ModalidadeEntrega = 'no_ato' | 'a_retirar' | 'entregar' | 'encomenda'

export const ROTULO_MODALIDADE: Record<ModalidadeEntrega, string> = {
  no_ato: 'No ato',
  a_retirar: 'Retirar depois',
  entregar: 'Entrega',
  encomenda: 'Encomenda',
}

export function modalidadeDoPedido(prazoEntrega: unknown): ModalidadeEntrega {
  return prazoEntrega === 'a_retirar' || prazoEntrega === 'entregar' || prazoEntrega === 'encomenda' ? prazoEntrega : 'no_ato'
}

export type EtapaLogistica =
  | 'aguardando_pagamento'
  | 'aguardando_separacao'
  | 'em_separacao'
  | 'separado'
  | 'saiu_para_entrega'
  | 'entregue'
  | 'cancelado'
  /** Devolvido por inteiro antes de sair do estoque: nada mais a separar nem a entregar. */
  | 'devolvido'

export const ROTULO_ETAPA: Record<EtapaLogistica, string> = {
  devolvido: 'Devolvido',
  aguardando_pagamento: 'Aguardando pagamento',
  aguardando_separacao: 'Aguardando separa????o',
  em_separacao: 'Em separa????o',
  separado: 'Separado',
  saiu_para_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
}

/** Etapa do pedido (aceita os status antigos: "pago" e "saiu_estoque"). */
export function etapaDoPedido(pedido: Record<string, unknown>): EtapaLogistica {
  const status = String(pedido.status ?? '')
  if (status in ROTULO_ETAPA) return status as EtapaLogistica
  if (status === 'saiu_estoque' || pedido.saidaEstoque) {
    return modalidadeDoPedido(pedido.prazoEntrega) === 'entregar' ? 'saiu_para_entrega' : 'entregue'
  }
  if (status === 'pago') return 'aguardando_separacao'
  return 'aguardando_pagamento'
}


/** Normaliza um c??digo bipado ou digitado (espa??os, caixa). */
export function normalizarCodigo(valor: unknown): string {
  return String(valor ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
}

/** O c??digo bipado ?? deste endere??o? Aceita com ou sem os separadores (ex.: A-01-02 = A0102). */
export function confereEndereco(bipado: string, endereco: string | null | undefined): boolean {
  if (!endereco) return false
  const a = normalizarCodigo(bipado)
  const b = normalizarCodigo(endereco)
  return a === b || a.replace(/[^A-Z0-9]/g, '') === b.replace(/[^A-Z0-9]/g, '')
}

/**
 * L?? um c??digo de produto: c??digo de barras ou SKU valem 1 unidade; o c??digo de uma
 * embalagem fechada (caixa master) vale a quantidade da caixa. Devolve null se n??o ?? do produto.
 */
export function lerCodigoProduto(
  bipado: string,
  produto: Record<string, unknown> | null | undefined
): { fator: number; embalagem: boolean } | null {
  if (!produto) return null
  const valor = normalizarCodigo(bipado)
  if (!valor) return null
  if ([produto.codigoBarras, produto.sku].some((c) => c != null && String(c).trim() && normalizarCodigo(c) === valor)) {
    return { fator: 1, embalagem: false }
  }
  // Cadastro de produto: embalagensMaster [{ codigoBarras, quantidade }].
  for (const e of Array.isArray(produto.embalagensMaster) ? produto.embalagensMaster : []) {
    const emb = (e ?? {}) as { codigoBarras?: unknown; quantidade?: unknown }
    if (emb.codigoBarras != null && String(emb.codigoBarras).trim() && normalizarCodigo(emb.codigoBarras) === valor) {
      const fator = Number(emb.quantidade)
      return { fator: Number.isFinite(fator) && fator > 0 ? fator : 1, embalagem: true }
    }
  }
  // Formato antigo: codigosBarrasEmbalagem ['789???'] ou [{ codigo, quantidade }].
  for (const e of Array.isArray(produto.codigosBarrasEmbalagem) ? produto.codigosBarrasEmbalagem : []) {
    const codigo = typeof e === 'object' && e ? (e as { codigo?: unknown }).codigo : e
    if (codigo == null || normalizarCodigo(codigo) !== valor) continue
    const fator = typeof e === 'object' && e ? Number((e as { quantidade?: unknown }).quantidade) : NaN
    return { fator: Number.isFinite(fator) && fator > 0 ? fator : 1, embalagem: true }
  }
  return null
}

/** O c??digo bipado ?? deste produto (c??digo de barras, embalagem fechada ou SKU)? */
export function confereProduto(bipado: string, produto: Record<string, unknown> | null | undefined): boolean {
  return lerCodigoProduto(bipado, produto) != null
}

/** Data local de hoje no formato AAAA-MM-DD. */
export function hojeLocal(agora = new Date()): string {
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`
}

/** Valida o agendamento da entrega. Devolve o erro em texto ou ''. */
export function validarAgendamento(data: string, hora: string, hoje = hojeLocal()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return 'Informe a data da entrega.'
  if (data < hoje) return 'A data da entrega n??o pode ser no passado.'
  if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return 'Hor??rio inv??lido. Use HH:MM.'
  return ''
}

/** A separa????o de uma entrega deve sair? Sai no dia agendado (ou antes, se j?? passou). */
export function entregaLiberadaParaSeparar(agendamento: { data?: string | null } | null | undefined, hoje = hojeLocal()): boolean {
  return !!agendamento?.data && agendamento.data <= hoje
}

/**
 * Prioridade da separa????o (1 = cr??tica). No ato e retirada/encomenda pedida no totem t??m o
 * cliente esperando na loja: 1. Entrega de manh??: 2. Entrega ?? tarde ou sem hor??rio: 3.
 * Na fila, a prioridade ainda sobe com o tempo de espera (ver prioridadeEfetiva).
 */
export function prioridadeDaSeparacao(modalidade: ModalidadeEntrega, hora?: string | null, regra: PrioridadeSeparacao = PRIORIDADE_SEPARACAO_PADRAO): number {
  if (modalidade === 'no_ato') return regra.no_ato
  if (modalidade === 'a_retirar') return regra.a_retirar
  if (modalidade === 'encomenda') return regra.encomenda
  if (hora && hora < regra.horaCorteEntrega) return regra.entregaAntes
  return regra.entregaDepois
}

/** Prioridade com que a separa????o nasce, por tipo de venda (Configura????es ??? Log??stica). */
export type PrioridadeSeparacao = {
  no_ato: number
  a_retirar: number
  encomenda: number
  /** Entrega agendada antes do hor??rio de corte. */
  entregaAntes: number
  /** Entrega agendada a partir do hor??rio de corte, ou sem hor??rio. */
  entregaDepois: number
  /** HH:MM */
  horaCorteEntrega: string
}

export const PRIORIDADE_SEPARACAO_PADRAO: PrioridadeSeparacao = {
  no_ato: 1,
  a_retirar: 1,
  encomenda: 1,
  entregaAntes: 2,
  entregaDepois: 3,
  horaCorteEntrega: '12:00',
}

export const TIPOS_DE_VENDA_NA_SEPARACAO: readonly { chave: Exclude<keyof PrioridadeSeparacao, 'horaCorteEntrega'>; rotulo: string }[] = [
  { chave: 'no_ato', rotulo: 'Venda no ato (cliente esperando)' },
  { chave: 'a_retirar', rotulo: 'Retirar depois' },
  { chave: 'encomenda', rotulo: 'Encomenda' },
  { chave: 'entregaAntes', rotulo: 'Entrega agendada antes do hor??rio de corte' },
  { chave: 'entregaDepois', rotulo: 'Entrega agendada depois do corte ou sem hor??rio' },
]

/** Confere e completa o que veio da tela (o que n??o veio fica como est?? em `base`). */
export function validarPrioridadeSeparacao(entrada: unknown, base: PrioridadeSeparacao = PRIORIDADE_SEPARACAO_PADRAO): { erro: string } | { prioridade: PrioridadeSeparacao } {
  const e = (entrada ?? {}) as Record<string, unknown>
  const prioridade = { ...base }
  for (const { chave } of TIPOS_DE_VENDA_NA_SEPARACAO) {
    const v = e[chave]
    if (v === undefined) continue
    const n = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN
    if (!Number.isInteger(n) || n < 1 || n > 5) return { erro: 'A prioridade da separa????o vai de 1 (cr??tica) a 5.' }
    prioridade[chave] = n
  }
  if (e.horaCorteEntrega !== undefined) {
    const hora = String(e.horaCorteEntrega)
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { erro: 'Informe o hor??rio de corte da entrega no formato HH:MM.' }
    prioridade.horaCorteEntrega = hora
  }
  return { prioridade }
}

/** Quem bateu ponto hoje e ainda n??o saiu (n??mero ??mpar de batidas). */
export function estaNoTurno(batidas: string[] | null | undefined): boolean {
  return Array.isArray(batidas) && batidas.length % 2 === 1
}
