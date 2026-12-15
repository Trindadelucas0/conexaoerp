/**
 * Regras de pagamento no caixa.
 *
 * O custo para a empresa fica na condi????o de pagamento (Configura????es ??? Financeiro ??? Condi????es
 * de Pagamento): um custo (%) para as formas sem parcela e, no cart??o de cr??dito, um custo
 * para cada quantidade de parcelas. Com isso:
 *  - o caixa n??o recebe em pagamento mais caro que o negociado no or??amento (ex.: negociado
 *    cr??dito em 1x, cliente quer 12x);
 *  - o cr??dito do cliente que veio de uma venda paga em condi????o cara n??o entra em venda
 *    negociada em condi????o mais barata (ex.: devolu????o de venda em 12x usada no dinheiro).
 * As duas travas ligam/desligam em Configura????es ??? Vendas ??? Par??metros de vendas.
 */

export type RegrasPagamento = {
  /** N??o receber em pagamento de custo maior que o negociado no or??amento. */
  travarFormaMaisCara: boolean
  /** N??o usar cr??dito do cliente que veio de venda de custo maior que o negociado. */
  travarCreditoDeFormaMaisCara: boolean
}

export const REGRAS_PAGAMENTO_PADRAO: RegrasPagamento = {
  travarFormaMaisCara: true,
  travarCreditoDeFormaMaisCara: true,
}

export function normalizarRegrasPagamento(bruto: unknown): RegrasPagamento {
  const obj = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
  return {
    travarFormaMaisCara: typeof obj.travarFormaMaisCara === 'boolean' ? obj.travarFormaMaisCara : REGRAS_PAGAMENTO_PADRAO.travarFormaMaisCara,
    travarCreditoDeFormaMaisCara:
      typeof obj.travarCreditoDeFormaMaisCara === 'boolean'
        ? obj.travarCreditoDeFormaMaisCara
        : REGRAS_PAGAMENTO_PADRAO.travarCreditoDeFormaMaisCara,
  }
}

/** Mensagem de erro, ou null se as regras podem ser gravadas. */
export function validarRegrasPagamento(bruto: unknown): string | null {
  if (bruto === undefined) return null
  if (!bruto || typeof bruto !== 'object') return 'Regras de pagamento inv??lidas.'
  const obj = bruto as Record<string, unknown>
  for (const campo of ['travarFormaMaisCara', 'travarCreditoDeFormaMaisCara'] as const) {
    if (obj[campo] !== undefined && typeof obj[campo] !== 'boolean') return 'Regras de pagamento: marque sim ou n??o em cada trava.'
  }
  return null
}

/** Custos cadastrados na condi????o de pagamento do or??amento. */
export type CustoDaCondicao = {
  /** Nome da condi????o, para os textos. */
  nome?: string | null
  /** Custo (%) das formas sem parcela (dinheiro, Pix, d??bito, boleto). */
  custoPercentual: number
  /** Cart??o de cr??dito: custo (%) por quantidade de parcelas (posi????o 0 = 1x). */
  custoParcelas: readonly number[]
  /** Formas da condi????o. Sem isto, todas as formas usam os custos acima (cadastro antigo). */
  formas?: readonly string[]
  /**
   * Formas fora da condi????o: custo (%) pelo cadastro das outras condi????es ativas daquela forma
   * (o maior, se houver mais de uma). Forma sem condi????o cadastrada fica de fora: custo desconhecido.
   */
  custoOutrasFormas?: Readonly<Record<string, number>>
  /** Cr??dito fora da condi????o: custo (%) por parcela (posi????o 0 = 1x), pelas condi????es de cr??dito. */
  custoOutrasParcelas?: readonly number[]
}

/**
 * Custo (%) de receber nessa forma/parcelas. Na forma da condi????o, o cadastrado nela; fora dela,
 * o das outras condi????es daquela forma; null quando n??o h?? custo cadastrado para ela.
 * Cr??dito do cliente custa 0.
 */
export function custoConhecido(custos: CustoDaCondicao, forma: string | null | undefined, parcelas?: number | null): number | null {
  if (forma === 'credito_cliente') return 0
  const n = Math.max(1, Math.floor(Number(parcelas) || 1))
  if (!custos.formas || (forma && custos.formas.includes(forma))) {
    if (forma === 'cartao_credito' && custos.custoParcelas.length) {
      // Al??m da tabela (n??o deveria acontecer): vale o custo da ??ltima parcela cadastrada.
      return Number(custos.custoParcelas[Math.min(n, custos.custoParcelas.length) - 1]) || 0
    }
    return Number(custos.custoPercentual) || 0
  }
  if (forma === 'cartao_credito') {
    const tabela = custos.custoOutrasParcelas ?? []
    return n <= tabela.length ? Number(tabela[n - 1]) || 0 : null
  }
  const custo = forma ? custos.custoOutrasFormas?.[forma] : undefined
  return typeof custo === 'number' ? custo : null
}

/** Custo (%) de receber nessa forma/parcelas; sem custo cadastrado conta 0. */
export function custoDoPagamento(custos: CustoDaCondicao, forma: string | null | undefined, parcelas?: number | null): number {
  return custoConhecido(custos, forma, parcelas) ?? 0
}

const ROTULOS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao_debito: 'Cart??o de d??bito',
  cartao_credito: 'Cart??o de cr??dito',
  boleto: 'Boleto',
}

/** "Cart??o de cr??dito em 12x", "Pix"??? */
export function rotuloPagamento(forma: string, parcelas?: number | null): string {
  const nome = ROTULOS[forma] ?? forma
  return forma === 'cartao_credito' && parcelas ? `${nome} em ${parcelas}x` : nome
}

export type PagamentoNegociado = {
  /** Forma negociada; '' quando a condi????o aceita v??rias e o vendedor n??o fixou as parcelas. */
  forma: string
  parcelas: number | null
  /** Custo (%) do que foi negociado: o teto do que o caixa pode receber. */
  custo: number
  rotulo: string
}

type OrcamentoNegociado = {
  formasPagamento?: unknown
  parcelasEscolhidas?: unknown
  parcelasCredito?: unknown
}

/**
 * O que foi negociado no or??amento, para comparar com o que o caixa quer receber. O pre??o do
 * or??amento ?? o do pagamento negociado e n??o muda no caixa; o cliente pode trocar para outro
 * pagamento de custo igual ou menor (ex.: negociado Pix com o mesmo custo do cr??dito em 6x ???
 * 6x passa; 7x, mais caro, n??o).
 *  - Parcelas do cr??dito escolhidas pelo vendedor ??? cr??dito nessas parcelas.
 *  - Sem parcelas escolhidas e a condi????o aceita outras formas ??? o custo dessas formas (o
 *    pre??o do or??amento ?? o delas).
 *  - Condi????o s?? de cr??dito, sem parcelas escolhidas ??? cr??dito em 1x.
 *  - Or??amento sem condi????o cadastrada (antigo) ??? null: nada ?? travado.
 */
export function pagamentoNegociado(o: OrcamentoNegociado, custos: CustoDaCondicao | null | undefined): PagamentoNegociado | null {
  if (!custos) return null
  const formas = Array.isArray(o.formasPagamento) ? o.formasPagamento.filter((f): f is string => typeof f === 'string' && f in ROTULOS) : []
  if (!formas.length) return null
  const aceitaCredito = formas.includes('cartao_credito')
  const escolhidas = Math.floor(Number(o.parcelasEscolhidas)) || 0
  const noCredito = (n: number): PagamentoNegociado => ({
    forma: 'cartao_credito',
    parcelas: n,
    custo: custoDoPagamento(custos, 'cartao_credito', n),
    rotulo: rotuloPagamento('cartao_credito', n),
  })
  if (aceitaCredito && escolhidas >= 1) return noCredito(escolhidas)
  const outras = formas.filter((f) => f !== 'cartao_credito')
  if (!outras.length) return noCredito(1)
  return {
    forma: outras.length === 1 ? outras[0] : '',
    parcelas: null,
    custo: custoDoPagamento(custos, outras[0]),
    rotulo: outras.map((f) => ROTULOS[f]).join(', '),
  }
}

const TOLERANCIA = 0.0001

/** Recusa (texto) se o pagamento custa mais para a empresa que o negociado; '' se pode. */
export function recusaFormaMaisCara(
  regras: RegrasPagamento,
  negociado: PagamentoNegociado | null,
  custos: CustoDaCondicao | null | undefined,
  forma: string,
  parcelas?: number | null
): string {
  if (!regras.travarFormaMaisCara || !negociado || !custos || !(forma in ROTULOS)) return ''
  const custo = custoConhecido(custos, forma, parcelas)
  if (custo === null) {
    return `${rotuloPagamento(forma, parcelas)} n??o tem custo cadastrado (nenhuma condi????o de pagamento ativa cobre). Cadastre a condi????o em Configura????es ??? Financeiro ??? Condi????es de Pagamento ou receba no negociado (${negociado.rotulo}).`
  }
  if (custo <= negociado.custo + TOLERANCIA) return ''
  const pct = (v: number) => `${v.toLocaleString('pt-BR')}%`
  return `${rotuloPagamento(forma, parcelas)} custa mais para a empresa (${pct(custo)}) que o negociado no or??amento (${negociado.rotulo}, ${pct(negociado.custo)}). Receba no que foi negociado ou em outro de custo igual ou menor, ou pe??a ao vendedor para renegociar o or??amento.`
}

/**
 * O caixa pode receber nesta forma? Cada condi????o tem uma forma; o caixa troca para outra
 * se ela custa para a empresa igual ou menos que o negociado (trava de Par??metros de vendas).
 *  - Or??amento sem condi????o (antigo), forma da condi????o ou cr??dito do cliente ??? pode.
 *  - Boleto fora da condi????o ??? n??o (os prazos do boleto v??m da condi????o).
 *  - Trava desligada ??? pode; ligada ??? compara o custo (recusaFormaMaisCara).
 */
export function recusaFormaNoCaixa(
  regras: RegrasPagamento,
  formasAceitas: readonly string[] | null | undefined,
  negociado: PagamentoNegociado | null,
  custos: CustoDaCondicao | null | undefined,
  forma: string,
  parcelas?: number | null
): string {
  if (!formasAceitas?.length || formasAceitas.includes(forma) || forma === 'credito_cliente') return ''
  if (forma === 'boleto') return 'Boleto s?? ?? recebido quando a condi????o do or??amento ?? de boleto (os prazos v??m dela). Pe??a ao vendedor para trocar a condi????o.'
  if (!regras.travarFormaMaisCara) return ''
  if (!negociado || !custos) return `${rotuloPagamento(forma)} n??o ?? a forma da condi????o deste or??amento.`
  return recusaFormaMaisCara(regras, negociado, custos, forma, parcelas)
}

/** Custo da venda que gerou o cr??dito (gravado na conta de cr??dito, na devolu????o). */
export type OrigemDoCredito = { custo: number; rotulo: string }

/**
 * Pagamento mais caro de um pedido (dividido: a parte mais cara), pelos custos da condi????o
 * dele, para marcar o cr??dito gerado na devolu????o. Sem condi????o ou sem pagamento ??? null
 * (cr??dito sem trava).
 */
export function origemDoCredito(
  pagamento: { forma?: unknown; numeroParcelas?: unknown; partes?: unknown } | null | undefined,
  custos: CustoDaCondicao | null | undefined
): OrigemDoCredito | null {
  if (!pagamento || !custos) return null
  const partes = Array.isArray(pagamento.partes) ? (pagamento.partes as Array<{ forma?: unknown; numeroParcelas?: unknown }>) : []
  const candidatas = (partes.length ? partes : [pagamento])
    .map((p) => ({ forma: String(p.forma ?? ''), parcelas: Math.floor(Number(p.numeroParcelas)) || null }))
    .filter((p) => p.forma in ROTULOS)
    .map((p) => {
      const parcelas = p.forma === 'cartao_credito' ? p.parcelas ?? 1 : null
      return { custo: custoDoPagamento(custos, p.forma, parcelas), rotulo: rotuloPagamento(p.forma, parcelas) }
    })
  if (!candidatas.length) return null
  return candidatas.reduce((maior, c) => (c.custo > maior.custo ? c : maior))
}

/** O cr??dito (pela origem) pode ser usado numa venda com esse negociado? */
export function creditoPodeSerUsado(regras: RegrasPagamento, negociado: PagamentoNegociado | null, origem: OrigemDoCredito | null | undefined): boolean {
  if (!regras.travarCreditoDeFormaMaisCara || !negociado || !origem) return true
  return (Number(origem.custo) || 0) <= negociado.custo + TOLERANCIA
}
