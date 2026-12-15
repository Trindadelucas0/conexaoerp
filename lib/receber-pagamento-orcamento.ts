import {
  FORMAS_PAGAMENTO_UI,
  rotuloFormaPagamento,
  type FormaPagamentoUi,
} from '@/lib/receber-pagamento-desenvolvimento'
import { OPCOES_CONDICAO_PAGAMENTO } from '@/lib/orcamento-layout'
import { precoNaCondicao } from '@/lib/financeiro/condicoes-pagamento'
import type { CustoDaCondicao, PagamentoNegociado, RegrasPagamento } from '@/lib/financeiro/regras-pagamento'

export type OrcamentoRecebimento = {
  id: string
  numero: string
  data: string
  validade: string
  status: string
  vendedorId: string
  clienteNome: string
  cnpj: string
  telefone: string
  email: string
  condicaoPagamento: string
  /** Condi????o cadastrada: nome e formas aceitas (vazio = or??amento antigo, aceita qualquer forma). */
  condicaoPagamentoNome?: string | null
  formasPagamento?: string[]
  /** Com condi????o cadastrada que aceita cr??dito: m??ximo de parcelas. */
  parcelasCredito?: number | null
  /** Parcelas no cr??dito previstas no or??amento. */
  parcelasEscolhidas?: number | null
  /** Cr??dito do cliente (devolu????es) dispon??vel hoje. */
  creditoDisponivel?: number
  /** Cr??dito que n??o entra neste or??amento: veio de venda paga em forma mais cara que a negociada. */
  creditoBloqueado?: number
  /** Cr??dito que o vendedor marcou no or??amento para usar. */
  creditoUsado?: number
  /** Forma negociada no or??amento e as regras de custo da forma (Par??metros de vendas). */
  pagamentoNegociado?: PagamentoNegociado | null
  regrasPagamento?: RegrasPagamento
  /** Custos (para a empresa) cadastrados na condi????o do or??amento; null sem condi????o. */
  custoCondicao?: CustoDaCondicao | null
  /** % da condi????o que o vendedor embutiu no pre??o do or??amento. */
  ajusteCondicaoPercentual?: number
  descontoTotal: number
  valorFrete: number
  outrasDespesas: number
  total: number
  itens: Array<{
    id: string
    codigo: string
    descricao: string
    quantidade: number
    unidade: string
    precoUnitario: number
    percentualDesconto: number
  }>
  jaRecebido?: boolean
}

export type OrcamentoListaReceber = {
  id: string
  numero: string
  data: string
  clienteNome: string
  vendedorId: string
  condicaoPagamento: string
  condicaoPagamentoNome?: string | null
  total: number
  chamadoAtendente: boolean
  vendaChamadoId: string | null
}

export function rotuloCondicaoPagamento(valor: string) {
  if (!valor) return '???'
  const legados: Record<string, string> = { a_vista: '?? vista', '30_dias': '30 dias', '60_dias': '60 dias' }
  if (legados[valor]) return legados[valor]
  return OPCOES_CONDICAO_PAGAMENTO.find((item) => item.value === valor)?.label ?? valor
}

/**
 * T??tulo do bloco de parcelas na tela do pedido de venda: s?? fala em boleto ou cart??o
 * quando a venda ?? mesmo nessa forma. `formaPaga` ?? a forma recebida no caixa (vazio = ainda n??o pago).
 */
export function tituloParcelasDoPedido(pedido: {
  condicaoPagamento?: string | null
  formasPagamento?: string[] | null
  parametroBoletoNome?: string | null
  formaPaga?: string | null
}): string {
  const paga = pedido.formaPaga ?? ''
  if (paga) {
    if (paga === 'boleto') return 'Parcelas do boleto'
    if (paga === 'cartao_credito' || paga === 'cartao_debito') return 'Parcelas do cart??o (a receber da adquirente)'
    // Pagamento dividido (formas juntas com "+"): as parcelas podem ser de mais de uma forma.
    if (paga.includes('+')) return 'Parcelas do pagamento'
    return 'Parcelas recebidas no caixa'
  }
  const formas = pedido.formasPagamento ?? []
  const soBoleto = pedido.condicaoPagamento === 'boleto' || Boolean(pedido.parametroBoletoNome) || (formas.length === 1 && formas[0] === 'boleto')
  return soBoleto ? 'Parcelas do boleto' : 'Parcelas a receber'
}

/**
 * Forma em que o caixa abre: a combinada no or??amento. Condi????o que ?? a pr??pria forma
 * (cart??o de cr??dito, boleto???) abre nela; "?? vista" abre em dinheiro; condi????o cadastrada
 * abre na forma aceita (Pix, se aceito; sen??o a primeira). Prazo antigo (30 dias???) abre em Pix.
 */
export function formaPadraoDoOrcamento(condicao: string, formasAceitas: readonly string[] = []): FormaPagamentoUi {
  const valida = (f: string): f is FormaPagamentoUi => FORMAS_PAGAMENTO_UI.some((x) => x.valor === f)
  const aceitas = formasAceitas.filter(valida)
  const aceita = (f: FormaPagamentoUi) => !aceitas.length || aceitas.includes(f)
  if (valida(condicao) && aceita(condicao)) return condicao
  if (condicao === 'a_vista' && aceita('dinheiro')) return 'dinheiro'
  if (aceitas.length) return aceitas.includes('pix') ? 'pix' : aceitas[0]
  return 'pix'
}

export function formaConfirmavelNoTotem(condicao: string, formaEscolhida: FormaPagamentoUi) {
  void condicao
  if (formaEscolhida === 'dinheiro' || formaEscolhida === 'boleto') return false
  return true
}

/*
 * O valor do pedido vem do or??amento e nunca muda no caixa, em qualquer forma ou parcela.
 * O que o caixa n??o pode ?? receber em pagamento de custo maior para a empresa que o negociado
 * (lib/financeiro/regras-pagamento); para isso, o vendedor ajusta o or??amento.
 */

/** Itens com o % da condi????o que o vendedor embutiu no pre??o, como no or??amento. */
export function itensDoOrcamento(
  orcamento: Pick<OrcamentoRecebimento, 'itens' | 'ajusteCondicaoPercentual'>
): OrcamentoRecebimento['itens'] {
  const pct = Number(orcamento.ajusteCondicaoPercentual) || 0
  if (!pct) return orcamento.itens
  return orcamento.itens.map((item) => ({ ...item, precoUnitario: precoNaCondicao(item.precoUnitario, pct) }))
}

/**
 * Parcelas que o cr??dito oferece: condi????o de cr??dito, de 1x ao m??ximo dela; condi????o de outra
 * forma, as parcelas que as condi????es de cr??dito cadastradas cobrem (o custo decide quais
 * passam); sem condi????o, as do cart??o.
 */
export function parcelasOferecidas(
  orcamento: Pick<OrcamentoRecebimento, 'formasPagamento' | 'parcelasCredito'> & Partial<Pick<OrcamentoRecebimento, 'custoCondicao'>>,
  doCartao: ReadonlyArray<{ numeroParcelas: number }>
): Array<{ numeroParcelas: number }> {
  const formas = orcamento.formasPagamento ?? []
  const maximo = !formas.length
    ? 0
    : formas.includes('cartao_credito')
      ? Math.floor(Number(orcamento.parcelasCredito)) || 0
      : orcamento.custoCondicao?.custoOutrasParcelas?.length ?? 0
  if (maximo) return Array.from({ length: maximo }, (_, i) => ({ numeroParcelas: i + 1 }))
  return [...doCartao]
}

export function formaEhCartao(forma: FormaPagamentoUi) {
  return forma === 'cartao_credito' || forma === 'cartao_debito'
}

export function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function totalLinhaOrcamento(item: OrcamentoRecebimento['itens'][number]) {
  const preco4 = Math.round(item.precoUnitario * 10000)
  const liquido4 = Math.round((preco4 * (100 - item.percentualDesconto)) / 100)
  return (Math.round((liquido4 * item.quantidade) / 100) / 100)
}

export function rotuloFormaParaComprovante(forma: string | null | undefined) {
  return rotuloFormaPagamento(forma)
}

export type ModoBuscaTotem = 'numero' | 'documento'

export function soDigitosTotem(texto: string) {
  return texto.replace(/\D/g, '')
}

export function termoBuscaTotem(modo: ModoBuscaTotem, digitos: string): string | null {
  const limpo = soDigitosTotem(digitos)
  if (modo === 'numero') {
    if (limpo.length < 1 || limpo.length > 6) return null
    return `ORC-${limpo.padStart(6, '0')}`
  }
  if (limpo.length === 11 || limpo.length === 14) return limpo
  return null
}

/** Normaliza leitura de leitor de c??digo ou teclado f??sico (Enter). */
export function termoBuscaLeitor(texto: string): string | null {
  const trimmed = texto.trim()
  if (!trimmed) return null

  const orc = /^ORC-(\d+)$/i.exec(trimmed)
  if (orc) {
    const seq = orc[1]!
    if (seq.length >= 1 && seq.length <= 6) return `ORC-${seq.padStart(6, '0')}`
    return trimmed.toUpperCase()
  }

  const digitos = soDigitosTotem(trimmed)
  if (digitos.length === 11 || digitos.length === 14) return digitos
  if (digitos.length >= 1 && digitos.length <= 6) return `ORC-${digitos.padStart(6, '0')}`
  return null
}

export function limiteDigitosTotem(modo: ModoBuscaTotem) {
  return modo === 'numero' ? 6 : 14
}

export function formatarVisorTotem(modo: ModoBuscaTotem, digitos: string): string {
  const limpo = soDigitosTotem(digitos)
  if (modo === 'numero') {
    return limpo ? `ORC-${limpo}` : 'ORC-'
  }
  if (limpo.length <= 11) {
    return limpo
      .replace(/^(\d{0,3})(\d{0,3})(\d{0,3})(\d{0,2}).*/, (_, a, b, c, d) => {
        let s = a
        if (b) s += `.${b}`
        if (c) s += `.${c}`
        if (d) s += `-${d}`
        return s
      })
      .replace(/\.$/, '')
  }
  return limpo
    .replace(/^(\d{0,2})(\d{0,3})(\d{0,3})(\d{0,4})(\d{0,2}).*/, (_, a, b, c, d, e) => {
      let s = a
      if (b) s += `.${b}`
      if (c) s += `.${c}`
      if (d) s += `/${d}`
      if (e) s += `-${e}`
      return s
    })
    .replace(/[./]$/, '')
}
