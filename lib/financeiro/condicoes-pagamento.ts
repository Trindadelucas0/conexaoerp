/**
 * Condi????es de pagamento (Configura????es ??? Financeiro ??? Condi????es de Pagamento).
 *
 * Cada condi????o tem uma forma (a mesma lista que o recebimento e o totem entendem), os prazos
 * do boleto ou o n??mero de parcelas do cart??o de cr??dito, e um ajuste no total: acr??scimo
 * (positivo) ou desconto (negativo), em %. O or??amento escolhe uma condi????o cadastrada.
 */

export const FORMAS_PAGAMENTO = [
  { valor: 'dinheiro', rotulo: 'Dinheiro' },
  { valor: 'pix', rotulo: 'Pix' },
  { valor: 'boleto', rotulo: 'Boleto' },
  { valor: 'cartao_debito', rotulo: 'Cart??o de D??bito' },
  { valor: 'cartao_credito', rotulo: 'Cart??o de Cr??dito' },
] as const

export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]['valor']

export type CondicaoPagamento = {
  id: string
  /** Ex.: "Boleto 30/60/90", "Pix ?? vista (5% de desconto)". */
  nome: string
  /**
   * Forma de pagamento da condi????o: uma s?? (cadastros antigos podem ter v??rias at?? serem
   * editados). As outras formas o caixa aceita pelo custo (lib/financeiro/regras-pagamento).
   */
  formas: FormaPagamento[]
  /** Boleto (quando aceito): dias de cada vencimento, contados da venda (ex.: [30, 60, 90]). */
  prazos: number[]
  /** Cart??o de cr??dito (quando aceito): n??mero m??ximo de parcelas. */
  parcelasMax: number | null
  /**
   * Cart??o de cr??dito: acr??scimo em % para cada quantidade de parcelas (posi????o 0 = 1x,
   * posi????o 1 = 2x???), uma por parcela at?? o m??ximo. 0 = sem acr??scimo.
   */
  acrescimoParcelas: number[]
  /** Ajuste no total das outras formas, em %: positivo = acr??scimo, negativo = desconto. */
  ajustePercentual: number
  /**
   * Custo para a empresa, em % da venda, das formas sem parcela (dinheiro, Pix, d??bito, boleto).
   * O caixa usa para n??o receber em pagamento mais caro que o negociado (lib/financeiro/regras-pagamento).
   */
  custoPercentual: number
  /** Cart??o de cr??dito: custo para a empresa (%) em cada quantidade de parcelas (posi????o 0 = 1x). */
  custoParcelas: number[]
  ativa: boolean
}

export const rotuloForma = (f: string) => FORMAS_PAGAMENTO.find((x) => x.valor === f)?.rotulo ?? f
export const rotuloFormas = (formas: readonly string[]) => formas.map(rotuloForma).join(', ')

/** Condi????es iniciais (sem ajuste): o sistema come??a como era antes do cadastro. */
const SEM_CUSTO = { custoPercentual: 0, custoParcelas: [] as number[] }
export const CONDICOES_PADRAO: CondicaoPagamento[] = [
  { id: 'cond-dinheiro', nome: 'Dinheiro', formas: ['dinheiro'], prazos: [], parcelasMax: null, acrescimoParcelas: [], ajustePercentual: 0, ...SEM_CUSTO, ativa: true },
  { id: 'cond-pix', nome: 'Pix', formas: ['pix'], prazos: [], parcelasMax: null, acrescimoParcelas: [], ajustePercentual: 0, ...SEM_CUSTO, ativa: true },
  { id: 'cond-debito', nome: 'Cart??o de D??bito', formas: ['cartao_debito'], prazos: [], parcelasMax: null, acrescimoParcelas: [], ajustePercentual: 0, ...SEM_CUSTO, ativa: true },
  { id: 'cond-credito-1x', nome: 'Cart??o de Cr??dito 1x', formas: ['cartao_credito'], prazos: [], parcelasMax: 1, acrescimoParcelas: [0], ajustePercentual: 0, custoPercentual: 0, custoParcelas: [0], ativa: true },
  { id: 'cond-boleto-30', nome: 'Boleto 30 dias', formas: ['boleto'], prazos: [30], parcelasMax: null, acrescimoParcelas: [], ajustePercentual: 0, ...SEM_CUSTO, ativa: true },
]

/** "30/60/90" ??? [30, 60, 90]; texto inv??lido ??? null. */
export function lerPrazos(texto: string): number[] | null {
  const limpo = texto.trim()
  if (!limpo) return []
  if (!/^\d+(\s*\/\s*\d+)*$/.test(limpo)) return null
  return limpo.split('/').map((p) => Number(p.trim()))
}

/** Condi????o como estava gravada antes de aceitar v??rias formas (uma forma e "parcelas"). */
type CondicaoAntiga = Partial<CondicaoPagamento> & { forma?: string; parcelas?: number | null }

/** Limpa o que veio da tela ou do banco (aceita tamb??m o formato antigo, de uma forma s??). */
export function limparCondicao(c: CondicaoAntiga, id: string): CondicaoPagamento {
  const pedidas: unknown[] = Array.isArray(c.formas) ? c.formas : c.forma ? [c.forma] : []
  // Na ordem da lista de formas, sem repetir e sem forma desconhecida.
  const formas = FORMAS_PAGAMENTO.map((f) => f.valor).filter((f) => pedidas.includes(f)) as FormaPagamento[]
  const aceitaBoleto = formas.includes('boleto')
  const aceitaCredito = formas.includes('cartao_credito')
  const parcelasMax = aceitaCredito ? Math.floor(Number(c.parcelasMax ?? c.parcelas)) || null : null
  const tabela = Array.isArray(c.acrescimoParcelas) ? c.acrescimoParcelas : []
  // Uma posi????o por parcela (1x at?? o m??ximo); o que faltar fica sem acr??scimo.
  const acrescimoParcelas =
    parcelasMax && parcelasMax >= 1 && parcelasMax <= 24
      ? Array.from({ length: parcelasMax }, (_, i) => arred2(Number(tabela[i]) || 0))
      : []
  // S?? cr??dito: o acr??scimo vem da tabela de parcelas; o ajuste geral vale para as outras formas.
  const soCredito = formas.length === 1 && aceitaCredito
  return {
    id,
    nome: String(c.nome ?? '').trim().slice(0, 60),
    formas,
    prazos: aceitaBoleto && Array.isArray(c.prazos) ? c.prazos.map((p) => Math.floor(Number(p))).slice(0, 24) : [],
    parcelasMax,
    acrescimoParcelas,
    ajustePercentual: soCredito ? 0 : arred2(Number(c.ajustePercentual) || 0),
    custoPercentual: soCredito ? 0 : arred2(Number(c.custoPercentual) || 0),
    // Uma posi????o por parcela, como o acr??scimo; o que faltar fica sem custo.
    custoParcelas: acrescimoParcelas.map((_, i) => arred2(Number((Array.isArray(c.custoParcelas) ? c.custoParcelas : [])[i]) || 0)),
    ativa: c.ativa !== false,
  }
}

const arred2 = (v: number) => Math.round(v * 100) / 100

/** Quantas parcelas seguidas, a partir de 1x, n??o t??m acr??scimo (o campo "Sem acr??scimo at??"). */
export function parcelasSemAcrescimo(acrescimoParcelas: readonly number[]): number {
  const primeira = acrescimoParcelas.findIndex((p) => p !== 0)
  return primeira < 0 ? acrescimoParcelas.length : primeira
}

/**
 * % que vale para um pagamento: no cr??dito em N parcelas, o acr??scimo da tabela da condi????o;
 * nas outras formas (ou sem parcelas definidas), o ajuste geral da condi????o.
 */
export function percentualDoPagamento(
  o: { acrescimoParcelas?: readonly number[] | null; ajusteGeralPercentual?: number | null; ajusteCondicaoPercentual?: number | null },
  forma: string | null | undefined,
  parcelas: number | null | undefined
): number {
  const tabela = o.acrescimoParcelas ?? []
  if (forma === 'cartao_credito' && parcelas && parcelas >= 1 && parcelas <= tabela.length) return Number(tabela[parcelas - 1]) || 0
  // Or??amento gravado antes da tabela por parcela: o ajuste da condi????o era um s??.
  return Number(o.ajusteGeralPercentual ?? o.ajusteCondicaoPercentual) || 0
}

export function validarCondicao(c: CondicaoPagamento, outras: readonly CondicaoPagamento[] = []): string {
  if (!c.nome) return 'D?? um nome ?? condi????o (ex.: Boleto 30/60/90).'
  if (outras.some((o) => o.id !== c.id && o.nome.trim().toLowerCase() === c.nome.trim().toLowerCase())) return `J?? existe uma condi????o chamada ???${c.nome}???.`
  if (!c.formas.length) return 'Escolha a forma de pagamento da condi????o.'
  // Uma forma por condi????o: a troca de forma no caixa ?? decidida pelo custo de cada uma.
  if (c.formas.length > 1) return 'Escolha s?? uma forma de pagamento por condi????o. As outras formas o caixa aceita pelo custo.'
  if (c.formas.includes('boleto')) {
    if (!c.prazos.length) return 'Boleto: informe os prazos em dias (ex.: 30/60/90).'
    if (c.prazos.some((p) => !Number.isInteger(p) || p < 0 || p > 720)) return 'Boleto: cada prazo entre 0 e 720 dias.'
    if (c.prazos.some((p, i) => i > 0 && p <= c.prazos[i - 1])) return 'Boleto: os prazos precisam ser crescentes (ex.: 30/60/90).'
  }
  if (c.formas.includes('cartao_credito') && !(c.parcelasMax && c.parcelasMax >= 1 && c.parcelasMax <= 24)) {
    return 'Cart??o de cr??dito: o prazo (m??ximo de parcelas) deve ser de 1 a 24.'
  }
  const foraDaFaixa = c.acrescimoParcelas.findIndex((p) => !Number.isFinite(p) || p < 0 || p > 100)
  if (foraDaFaixa >= 0) return `Cart??o de cr??dito: o acr??scimo de ${foraDaFaixa + 1}x deve ficar entre 0% e 100%.`
  if (!Number.isFinite(c.ajustePercentual) || c.ajustePercentual < -50 || c.ajustePercentual > 50) return 'Acr??scimo/desconto entre ???50% e +50%.'
  if (!Number.isFinite(c.custoPercentual) || c.custoPercentual < 0 || c.custoPercentual > 100) return 'Custo para a empresa: entre 0% e 100%.'
  const custoFora = c.custoParcelas.findIndex((p) => !Number.isFinite(p) || p < 0 || p > 100)
  if (custoFora >= 0) return `Cart??o de cr??dito: o custo de ${custoFora + 1}x deve ficar entre 0% e 100%.`
  return ''
}

/** Resumo da condi????o, ex.: "Pix, Boleto ?? boleto 30/60/90 dias ?? desconto de 3%". */
export function descreverCondicao(
  c: Pick<CondicaoPagamento, 'formas' | 'prazos' | 'parcelasMax' | 'ajustePercentual'> & { acrescimoParcelas?: readonly number[] }
): string {
  const partes: string[] = [c.formas.length ? rotuloFormas(c.formas) : 'Nenhuma forma marcada']
  if (c.formas.includes('boleto') && c.prazos.length) partes.push(`boleto ${c.prazos.join('/')} dias`)
  if (c.formas.includes('cartao_credito') && c.parcelasMax) {
    const tabela = c.acrescimoParcelas ?? []
    const semAcrescimo = parcelasSemAcrescimo(tabela)
    const texto = `cr??dito em at?? ${c.parcelasMax}x`
    if (!tabela.length || semAcrescimo >= tabela.length) partes.push(`${texto} sem acr??scimo`)
    else if (semAcrescimo === 0) partes.push(`${texto} com acr??scimo`)
    else partes.push(`${texto} (sem acr??scimo at?? ${semAcrescimo}x)`)
  }
  const fora = c.formas.includes('cartao_credito') ? ' nas outras formas' : ''
  if (c.ajustePercentual > 0) partes.push(`acr??scimo de ${c.ajustePercentual.toLocaleString('pt-BR')}%${fora}`)
  if (c.ajustePercentual < 0) partes.push(`desconto de ${Math.abs(c.ajustePercentual).toLocaleString('pt-BR')}%${fora}`)
  return partes.join(' ?? ')
}

/**
 * Recebimento: a forma escolhida ?? aceita pela condi????o do or??amento? Or??amento sem condi????o
 * cadastrada (antigo) aceita qualquer forma. Devolve a mensagem de recusa ou ''.
 */
/** Forma principal de um cadastro antigo com v??rias formas: cr??dito, depois boleto, depois a primeira. */
export function formaPrincipal(formas: readonly FormaPagamento[]): FormaPagamento | null {
  if (formas.includes('cartao_credito')) return 'cartao_credito'
  if (formas.includes('boleto')) return 'boleto'
  return formas[0] ?? null
}

export function recusaFormaNaoAceita(formasAceitas: readonly string[] | null | undefined, forma: string): string {
  if (!formasAceitas?.length || formasAceitas.includes(forma)) return ''
  return `${rotuloForma(forma)} n??o ?? aceito na condi????o deste or??amento. Formas aceitas: ${rotuloFormas(formasAceitas)}.`
}

type OrcamentoComCondicao ={ condicaoPagamento: string; condicaoPagamentoId?: string | null }

/** Valor do campo "Condi????o de pagamento" do or??amento: o id da condi????o ou, nos or??amentos antigos, "forma:<forma>". */
export function valorCondicaoNoSelect(o: OrcamentoComCondicao): string {
  if (o.condicaoPagamentoId) return o.condicaoPagamentoId
  return o.condicaoPagamento ? `forma:${o.condicaoPagamento}` : ''
}

/**
 * Op????es do campo "Condi????o de pagamento" do or??amento: as condi????es ativas, mais a que o
 * or??amento j?? tem quando ela foi inativada/exclu??da, ou a forma antiga (or??amento de antes do cadastro).
 */
export function opcoesCondicaoOrcamento(condicoes: readonly CondicaoPagamento[], o: OrcamentoComCondicao): Array<{ value: string; label: string }> {
  const opcoes = condicoes.filter((c) => c.ativa).map((c) => ({ value: c.id, label: c.nome }))
  const atual = valorCondicaoNoSelect(o)
  if (!atual || opcoes.some((op) => op.value === atual)) return opcoes
  if (o.condicaoPagamentoId) {
    const salva = condicoes.find((c) => c.id === o.condicaoPagamentoId)
    return [...opcoes, { value: atual, label: `${salva?.nome ?? rotuloForma(o.condicaoPagamento)} (inativa)` }]
  }
  return [...opcoes, { value: atual, label: `${rotuloForma(o.condicaoPagamento)} (anterior ??? escolha uma condi????o cadastrada)` }]
}

/**
 * Pre??o unit??rio com o acr??scimo (+) ou desconto (???) da condi????o embutido, arredondado ao centavo.
 * O pre??o gravado no item fica o de tabela; o or??amento mostra e soma este.
 */
export function precoNaCondicao(preco: unknown, ajustePercentual: unknown): number {
  const valor = Number(preco) || 0
  const pct = Number(ajustePercentual) || 0
  if (!pct) return valor
  return Math.round(Number((valor * (100 + pct)).toFixed(6))) / 100
}
