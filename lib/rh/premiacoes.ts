/**
 * Premia????es (Pessoas ??? Sal??rios ??? aba "Premia????es"): pr??mio em R$ pago no m??s a quem
 * ocupa os cargos da regra e cumpre a condi????o. Tr??s tipos:
 *  - Assiduidade: assiduidade (e, se quiser, pontualidade) do ponto acima do m??nimo.
 *  - Meta de vendas: percentual atingido da meta do m??s (do vendedor ou da empresa),
 *    a mesma de Configura????es ??? Vendas ??? Metas de Vendas.
 *  - Meta de separa????o: um indicador do WMS (itens/h, miss??es, no prazo, precis??o) bate a meta.
 * Um cargo pode estar em v??rias regras: os pr??mios somam.
 */
import type { FonteSeparacao, RealizadoSeparacao } from './desempenho'

export type TipoPremiacao = 'assiduidade' | 'meta_vendas' | 'meta_separacao'
export type BaseMetaVendas = 'vendedor' | 'empresa'

export type RegraPremiacao = {
  id: string
  nome: string
  tipo: TipoPremiacao
  cargoIds: string[]
  /** Pr??mio em R$ no m??s. */
  valor: number
  ativo: boolean
  /** Assiduidade: m??nimo em % (100 = nenhuma falta). */
  assiduidadeMinima?: number | null
  /** Assiduidade: pontualidade m??nima em % (null = n??o exige). */
  pontualidadeMinima?: number | null
  /** Meta de vendas: meta do pr??prio vendedor ou a meta geral da empresa. */
  baseMetaVendas?: BaseMetaVendas | null
  /** Meta de vendas: percentual m??nimo da meta atingido. */
  atingimentoMinimo?: number | null
  /** Meta de separa????o: indicador do WMS e a meta dele. */
  indicadorSeparacao?: FonteSeparacao | null
  metaSeparacao?: number | null
}

export type DadosRegraPremiacao = Omit<RegraPremiacao, 'id'>

export const TIPOS_PREMIACAO: readonly { valor: TipoPremiacao; rotulo: string; ajuda: string }[] = [
  { valor: 'assiduidade', rotulo: 'Assiduidade', ajuda: 'Paga a quem n??o faltou (ou faltou pouco) no m??s, pelo ponto.' },
  { valor: 'meta_vendas', rotulo: 'Meta de vendas', ajuda: 'Paga quando a meta do m??s (Configura????es ??? Vendas ??? Metas de Vendas) ?? atingida.' },
  { valor: 'meta_separacao', rotulo: 'Meta de separa????o', ajuda: 'Paga quando um indicador da separa????o (WMS) bate a meta do m??s.' },
]

export const INDICADORES_SEPARACAO: readonly { valor: FonteSeparacao; rotulo: string; unidade: string; percentual: boolean }[] = [
  { valor: 'separacao_itens_hora', rotulo: 'Itens separados por hora', unidade: 'itens/h', percentual: false },
  { valor: 'separacao_missoes', rotulo: 'Miss??es de separa????o conclu??das', unidade: 'miss??es', percentual: false },
  { valor: 'separacao_no_prazo', rotulo: 'Miss??es no prazo', unidade: '%', percentual: true },
  { valor: 'separacao_precisao', rotulo: 'Precis??o das leituras', unidade: '%', percentual: true },
]

const TIPOS = new Set<string>(TIPOS_PREMIACAO.map((t) => t.valor))
const INDICADORES = new Set<string>(INDICADORES_SEPARACAO.map((i) => i.valor))

const numero = (v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}

const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

/** Deixa s?? os campos do tipo escolhido (o resto vira null). */
export function limparRegraPremiacao(corpo: Record<string, unknown>): DadosRegraPremiacao {
  const tipo = String(corpo.tipo ?? '') as TipoPremiacao
  const cargoIds = Array.isArray(corpo.cargoIds) ? [...new Set(corpo.cargoIds.map(String).filter(Boolean))] : []
  const base: DadosRegraPremiacao = {
    nome: String(corpo.nome ?? '').trim(),
    tipo,
    cargoIds,
    valor: numero(corpo.valor) ?? NaN,
    ativo: corpo.ativo !== false,
    assiduidadeMinima: null,
    pontualidadeMinima: null,
    baseMetaVendas: null,
    atingimentoMinimo: null,
    indicadorSeparacao: null,
    metaSeparacao: null,
  }
  if (tipo === 'assiduidade') {
    base.assiduidadeMinima = numero(corpo.assiduidadeMinima) ?? NaN
    base.pontualidadeMinima = numero(corpo.pontualidadeMinima)
  }
  if (tipo === 'meta_vendas') {
    base.baseMetaVendas = (String(corpo.baseMetaVendas ?? '') || null) as BaseMetaVendas | null
    base.atingimentoMinimo = numero(corpo.atingimentoMinimo) ?? NaN
  }
  if (tipo === 'meta_separacao') {
    base.indicadorSeparacao = (String(corpo.indicadorSeparacao ?? '') || null) as FonteSeparacao | null
    base.metaSeparacao = numero(corpo.metaSeparacao) ?? NaN
  }
  return base
}

/** Erros por campo (vazio = pode salvar). */
export function validarRegraPremiacao(r: DadosRegraPremiacao): Record<string, string> {
  const e: Record<string, string> = {}
  const pct = (v: number | null | undefined) => v != null && v > 0 && v <= 100
  if (!r.nome) e.nome = 'Informe o nome da premia????o.'
  if (!TIPOS.has(r.tipo)) e.tipo = 'Escolha o tipo da premia????o.'
  if (!r.cargoIds.length) e.cargoIds = 'Marque pelo menos um cargo.'
  if (!(r.valor > 0)) e.valor = 'Informe o valor do pr??mio em R$ (maior que zero).'
  if (r.tipo === 'assiduidade') {
    if (!pct(r.assiduidadeMinima)) e.assiduidadeMinima = 'Assiduidade m??nima entre 1% e 100% (100% = nenhuma falta).'
    if (r.pontualidadeMinima != null && !pct(r.pontualidadeMinima)) e.pontualidadeMinima = 'Pontualidade m??nima entre 1% e 100%, ou deixe em branco.'
  }
  if (r.tipo === 'meta_vendas') {
    if (r.baseMetaVendas !== 'vendedor' && r.baseMetaVendas !== 'empresa') e.baseMetaVendas = 'Escolha qual meta vale: a do vendedor ou a da empresa.'
    if (!(r.atingimentoMinimo != null && r.atingimentoMinimo > 0 && r.atingimentoMinimo <= 200)) {
      e.atingimentoMinimo = 'Percentual da meta entre 1% e 200% (100% = bater a meta).'
    }
  }
  if (r.tipo === 'meta_separacao') {
    const indicador = INDICADORES_SEPARACAO.find((i) => i.valor === r.indicadorSeparacao)
    if (!r.indicadorSeparacao || !INDICADORES.has(r.indicadorSeparacao)) e.indicadorSeparacao = 'Escolha o indicador da separa????o.'
    if (!(r.metaSeparacao != null && r.metaSeparacao > 0)) e.metaSeparacao = 'Informe a meta do indicador (maior que zero).'
    else if (indicador?.percentual && r.metaSeparacao > 100) e.metaSeparacao = 'Este indicador ?? em %: a meta vai at?? 100.'
  }
  return e
}

/** "Assiduidade ??? 100% e pontualidade ??? 95%" ??? a condi????o em uma linha. */
export function descreverCondicao(r: Pick<RegraPremiacao, 'tipo'> & Partial<RegraPremiacao>): string {
  if (r.tipo === 'assiduidade') {
    const base = r.assiduidadeMinima === 100 ? 'Nenhuma falta no m??s' : `Assiduidade de ${num(r.assiduidadeMinima ?? 0)}% ou mais`
    return r.pontualidadeMinima != null ? `${base} e pontualidade de ${num(r.pontualidadeMinima)}% ou mais` : base
  }
  if (r.tipo === 'meta_vendas') {
    const meta = r.baseMetaVendas === 'empresa' ? 'da meta geral da empresa' : 'da meta do pr??prio vendedor'
    return `Atingir ${num(r.atingimentoMinimo ?? 0)}% ou mais ${meta}`
  }
  if (r.tipo === 'meta_separacao') {
    const ind = INDICADORES_SEPARACAO.find((i) => i.valor === r.indicadorSeparacao)
    if (!ind) return '???'
    return `${ind.rotulo}: ${num(r.metaSeparacao ?? 0)}${ind.percentual ? '%' : ` ${ind.unidade}`} ou mais no m??s`
  }
  return '???'
}

export function rotuloTipoPremiacao(tipo: string): string {
  return TIPOS_PREMIACAO.find((t) => t.valor === tipo)?.rotulo ?? tipo
}

export function descreverPremio(r: Pick<RegraPremiacao, 'valor'>): string {
  return `${moeda(r.valor)} no m??s`
}

/** O que o m??s de uma pessoa trouxe (null = sem dado: n??o paga e diz por qu??). */
export type ResultadoMesPremiacao = {
  assiduidade?: number | null
  pontualidade?: number | null
  /** % atingido da meta do vendedor e da empresa. */
  atingimentoVendedor?: number | null
  atingimentoEmpresa?: number | null
  separacao?: RealizadoSeparacao
}

/** A pessoa ganha o pr??mio no m??s? Sempre com o motivo escrito. */
export function avaliarPremiacao(r: RegraPremiacao, mes: ResultadoMesPremiacao): { ganha: boolean; motivo: string } {
  if (!r.ativo) return { ganha: false, motivo: 'Premia????o inativa.' }
  if (r.tipo === 'assiduidade') {
    if (mes.assiduidade == null) return { ganha: false, motivo: 'Sem ponto apurado no m??s.' }
    if (mes.assiduidade < (r.assiduidadeMinima ?? 100)) return { ganha: false, motivo: `Assiduidade de ${num(mes.assiduidade)}%, abaixo de ${num(r.assiduidadeMinima ?? 100)}%.` }
    if (r.pontualidadeMinima != null) {
      if (mes.pontualidade == null) return { ganha: false, motivo: 'Sem pontualidade apurada no m??s.' }
      if (mes.pontualidade < r.pontualidadeMinima) return { ganha: false, motivo: `Pontualidade de ${num(mes.pontualidade)}%, abaixo de ${num(r.pontualidadeMinima)}%.` }
    }
    return { ganha: true, motivo: descreverCondicao(r) }
  }
  if (r.tipo === 'meta_vendas') {
    const atingido = r.baseMetaVendas === 'empresa' ? mes.atingimentoEmpresa : mes.atingimentoVendedor
    if (atingido == null) return { ganha: false, motivo: 'Sem meta de vendas cadastrada para o m??s.' }
    if (atingido < (r.atingimentoMinimo ?? 100)) return { ganha: false, motivo: `Atingiu ${num(atingido)}% da meta, abaixo de ${num(r.atingimentoMinimo ?? 100)}%.` }
    return { ganha: true, motivo: `Atingiu ${num(atingido)}% da meta.` }
  }
  const indicador = r.indicadorSeparacao
  const realizado = indicador ? mes.separacao?.[indicador] : null
  if (realizado == null) return { ganha: false, motivo: 'Sem separa????o registrada no m??s.' }
  if (realizado < (r.metaSeparacao ?? 0)) return { ganha: false, motivo: `Realizado ${num(realizado)}, abaixo da meta ${num(r.metaSeparacao ?? 0)}.` }
  return { ganha: true, motivo: `Realizado ${num(realizado)}, meta ${num(r.metaSeparacao ?? 0)}.` }
}
