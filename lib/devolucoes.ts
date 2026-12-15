/**
 * Devolu????o de vendas: o cliente devolve parte (ou tudo) de um pedido de venda.
 *
 *  - Cada devolu????o consome o saldo dos itens do pedido: vendeu 3 torneiras e
 *    devolveu 1 ??? saldo 2; tentar devolver 3 depois ?? recusado.
 *  - O frete (vendas com entrega) pode ser devolvido uma ??nica vez; o padr??o ?? n??o devolver.
 *  - Valor devolvido de cada item = valor l??quido pago por unidade (com desconto) ?? quantidade.
 */

export type ItemPedidoParaDevolucao = {
  id: string
  codigo?: string | null
  descricao: string
  unidade?: string | null
  quantidade: number
  precoUnitario?: number
  percentualDesconto?: number
  total?: number
}

export type PedidoParaDevolucao = {
  id: string
  numero: string | number
  clienteId?: string | null
  clienteNome: string
  valorFrete?: number | null
  itens: ItemPedidoParaDevolucao[]
}

export type ItemDevolvido = {
  itemId: string
  codigo: string
  descricao: string
  unidade: string
  quantidade: number
  valorUnitario: number
  total: number
}

/**
 * Etapas da devolu????o:
 *  - solicitada: o vendedor pediu; o cliente leva a mercadoria ?? log??stica.
 *  - recebida: a log??stica conferiu (c??digo de barras + qualidade com foto) e deu baixa ???
 *    aqui saem a nota de entrada, a volta ao estoque e o financeiro; gera o "guardar".
 *  - concluida: mercadoria guardada (ou devolu????o de pedido que ainda n??o tinha sa??do).
 *  - cancelada: a solicita????o foi cancelada antes da baixa.
 * Devolu????es antigas, sem status, contam como conclu??das.
 */
export type StatusDevolucao = 'solicitada' | 'recebida' | 'concluida' | 'cancelada'

export const ROTULO_STATUS_DEVOLUCAO: Record<StatusDevolucao, string> = {
  solicitada: 'Aguardando a mercadoria',
  recebida: 'Recebida ??? guardando',
  concluida: 'Conclu??da',
  cancelada: 'Cancelada',
}

export function statusDaDevolucao(d: { status?: string | null }): StatusDevolucao {
  return d.status === 'solicitada' || d.status === 'recebida' || d.status === 'cancelada' ? d.status : 'concluida'
}

/** Condi????o da mercadoria na confer??ncia de qualidade. */
export const CONDICOES_MERCADORIA = [
  { valor: 'perfeita', rotulo: 'Perfeita (pode voltar ?? venda)' },
  { valor: 'embalagem_danificada', rotulo: 'Embalagem danificada' },
  { valor: 'incompleta', rotulo: 'Faltando pe??as ou acess??rios' },
  { valor: 'avariada', rotulo: 'Avariada / com defeito' },
] as const

export type CondicaoMercadoria = (typeof CONDICOES_MERCADORIA)[number]['valor']

export function rotuloCondicao(valor: string | null | undefined): string {
  return CONDICOES_MERCADORIA.find((c) => c.valor === valor)?.rotulo ?? '???'
}

/** Registro de uma confer??ncia de qualidade (quem, quando, condi????o e foto). */
export type ConferenciaQualidade = {
  condicao: CondicaoMercadoria
  observacao: string
  /** Foto em baixa resolu????o (data URL JPEG). Nas listas vem s?? `temFoto`. */
  foto?: string
  temFoto?: boolean
  pessoaId: string
  pessoaNome: string
  em: string
}

/** Tamanho m??ximo da foto guardada (data URL), ~150 KB. */
export const TAMANHO_MAXIMO_FOTO = 200_000

/** A foto serve? Devolve o erro em texto ou ''. */
export function validarFoto(foto: unknown): string {
  if (typeof foto !== 'string' || !foto) return 'Tire a foto da mercadoria.'
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(foto)) return 'Foto em formato inv??lido.'
  if (foto.length > TAMANHO_MAXIMO_FOTO) return 'Foto grande demais. Tire de novo (a tela reduz a resolu????o sozinha).'
  return ''
}

export function validarQualidade(dados: { condicao?: unknown; foto?: unknown; observacao?: unknown }): string {
  if (!CONDICOES_MERCADORIA.some((c) => c.valor === dados.condicao)) return 'Escolha a condi????o da mercadoria.'
  if (dados.condicao !== 'perfeita' && !String(dados.observacao ?? '').trim()) return 'Descreva o problema encontrado na mercadoria.'
  return validarFoto(dados.foto)
}

/** Confer??ncia de um item na baixa: quantos j?? foram bipados e a qualidade registrada. */
export type ConferenciaItemDevolucao = {
  conferida: number
  qualidade: ConferenciaQualidade | null
}

export type EventoDevolucao = { em: string; pessoaNome: string; acao: string; detalhe: string }

export type DevolucaoVenda = {
  id: string
  numero: string
  data: string
  status?: StatusDevolucao
  /** Confer??ncia na log??stica, por item (chave = itemId). */
  conferencia?: Record<string, ConferenciaItemDevolucao>
  /** Quem deu a baixa (n??o pode ser quem guarda). */
  recebimento?: { pessoaId: string; pessoaNome: string; em: string } | null
  /** Requisi????es de guardar geradas na baixa. */
  requisicoesGuardar?: number[]
  motivoCancelamento?: string | null
  /** Hist??rico: solicita????o, bipagens, confer??ncias, baixa, guarda. */
  log?: EventoDevolucao[]
  pedidoId: string
  pedidoNumero: string
  clienteId: string | null
  clienteNome: string
  itens: ItemDevolvido[]
  devolveuFrete: boolean
  valorFrete: number
  totalItens: number
  total: number
  motivo: string
  registradoPor?: string
  /** Nota de entrada gerada automaticamente (devolu????o de venda). */
  notaFiscal?: { id: string; numero: number } | null
  /** Motivo de a nota de entrada n??o ter sido gerada. */
  avisoNota?: string | null
  /** Quanto foi abatido das parcelas em aberto do pedido. */
  abatidoNoFinanceiro?: number
  /** Conta a pagar de reembolso ao cliente (quando a venda j?? estava paga). */
  reembolso?: { id: string; codigo: unknown; valor: unknown } | null
  createdAt?: string
}

export type PedidoDeDevolucao = {
  itens: { itemId: string; quantidade: number }[]
  devolverFrete: boolean
  motivo?: string
}

export type SaldoItem = { vendida: number; devolvida: number; saldo: number }

const arred = (v: number) => Math.round(v * 100) / 100
/** Quantidades com at?? 3 casas (kg, m), sem ru??do de ponto flutuante. */
const arredQtd = (v: number) => Math.round(v * 1000) / 1000

/** Valor l??quido pago por unidade do item (j?? com desconto). */
export function valorUnitarioLiquido(item: ItemPedidoParaDevolucao): number {
  const qtd = Number(item.quantidade) || 0
  if (item.total != null && qtd > 0) return Number(item.total) / qtd
  const preco = Number(item.precoUnitario) || 0
  const desconto = Number(item.percentualDesconto) || 0
  return preco * (1 - desconto / 100)
}

/** Devolu????es que contam no saldo do pedido (solicita????o cancelada n??o conta). */
function devolucoesDoPedido(pedidoId: string, devolucoes: DevolucaoVenda[]) {
  return devolucoes.filter((d) => d.pedidoId === pedidoId && statusDaDevolucao(d) !== 'cancelada')
}

/** Saldo de cada item do pedido (vendido ??? j?? devolvido). */
export function saldoDosItens(pedido: PedidoParaDevolucao, devolucoes: DevolucaoVenda[]): Record<string, SaldoItem> {
  const doPedido = devolucoesDoPedido(pedido.id, devolucoes)
  const saldos: Record<string, SaldoItem> = {}
  for (const item of pedido.itens) {
    const vendida = Number(item.quantidade) || 0
    const devolvida = arredQtd(
      doPedido.reduce((s, d) => s + d.itens.filter((i) => i.itemId === item.id).reduce((x, i) => x + i.quantidade, 0), 0)
    )
    saldos[item.id] = { vendida, devolvida, saldo: arredQtd(Math.max(0, vendida - devolvida)) }
  }
  return saldos
}

/** O frete deste pedido ainda pode ser devolvido? (s?? vendas com frete, e uma vez). */
export function freteDisponivel(pedido: PedidoParaDevolucao, devolucoes: DevolucaoVenda[]): number {
  const valor = Number(pedido.valorFrete) || 0
  if (valor <= 0) return 0
  return devolucoesDoPedido(pedido.id, devolucoes).some((d) => d.devolveuFrete) ? 0 : valor
}

/** Pedido j?? devolvido por inteiro (nada mais a devolver)? */
export function pedidoTotalmenteDevolvido(pedido: PedidoParaDevolucao, devolucoes: DevolucaoVenda[]): boolean {
  const saldos = saldoDosItens(pedido, devolucoes)
  return pedido.itens.length > 0 && pedido.itens.every((i) => saldos[i.id].saldo <= 0)
}

export type ResultadoDevolucao = {
  erros: string[]
  /** Erro por item (chave = id do item do pedido), para mostrar na linha. */
  errosPorItem: Record<string, string>
  itens: ItemDevolvido[]
  valorFrete: number
  totalItens: number
  total: number
}

/** Confere a devolu????o contra o saldo do pedido e calcula os valores. */
export function montarDevolucao(
  pedido: PedidoParaDevolucao,
  devolucoesAnteriores: DevolucaoVenda[],
  pedidoDevolucao: PedidoDeDevolucao
): ResultadoDevolucao {
  const saldos = saldoDosItens(pedido, devolucoesAnteriores)
  const erros: string[] = []
  const errosPorItem: Record<string, string> = {}
  const itens: ItemDevolvido[] = []

  for (const pedida of pedidoDevolucao.itens) {
    const quantidade = Number(pedida.quantidade)
    if (!quantidade) continue
    const item = pedido.itens.find((i) => i.id === pedida.itemId)
    if (!item) {
      erros.push('Item n??o pertence a este pedido.')
      continue
    }
    const saldo = saldos[item.id].saldo
    if (!Number.isFinite(quantidade) || quantidade < 0) {
      errosPorItem[item.id] = 'Quantidade inv??lida.'
    } else if (quantidade > saldo + 1e-9) {
      errosPorItem[item.id] =
        saldo <= 0
          ? `${item.descricao}: j?? foi todo devolvido.`
          : `${item.descricao}: saldo para devolver ?? ${saldo.toLocaleString('pt-BR')}; voc?? informou ${quantidade.toLocaleString('pt-BR')}.`
    } else {
      const valorUnitario = valorUnitarioLiquido(item)
      itens.push({
        itemId: item.id,
        codigo: String(item.codigo ?? ''),
        descricao: item.descricao,
        unidade: String(item.unidade ?? ''),
        quantidade: arredQtd(quantidade),
        valorUnitario: arred(valorUnitario),
        total: arred(valorUnitario * quantidade),
      })
    }
  }
  erros.push(...Object.values(errosPorItem))

  const frete = freteDisponivel(pedido, devolucoesAnteriores)
  let valorFrete = 0
  if (pedidoDevolucao.devolverFrete) {
    if (frete > 0) valorFrete = frete
    else erros.push(Number(pedido.valorFrete) > 0 ? 'O frete deste pedido j?? foi devolvido.' : 'Este pedido n??o tem frete para devolver.')
  }

  if (!itens.length && !valorFrete && !erros.length) erros.push('Informe a quantidade de pelo menos um item a devolver.')

  const totalItens = arred(itens.reduce((s, i) => s + i.total, 0))
  return { erros, errosPorItem, itens, valorFrete, totalItens, total: arred(totalItens + valorFrete) }
}
