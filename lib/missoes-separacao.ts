/**
 * Miss??o de separa????o ??? regras puras, usadas pelo servidor e pelas telas.
 *
 *  - Uma miss??o = um pedido inteiro (todas as ordens de separa????o dele), com os itens na
 *    ordem do caminho no dep??sito (endere??o crescente).
 *  - Convoca????o ativa: a miss??o vai para um operador dispon??vel no coletor, que aceita ou
 *    recusa dentro do prazo; sem resposta, volta para a fila.
 *  - Tempo: conta do aceite ?? conclus??o, descontando as pausas. A meta ?? base + por item
 *    (linha) + por unidade, configur??vel.
 *  - Indicadores por operador: itens/hora, unidades/hora, % no prazo, precis??o das leituras.
 */
import { hojeLocal } from '@/lib/logistica'

export type StatusMissao = 'aguardando' | 'convocada' | 'em_execucao' | 'pausada' | 'concluida' | 'cancelada'

export const ROTULO_STATUS_MISSAO: Record<StatusMissao, string> = {
  aguardando: 'Na fila',
  convocada: 'Convocada (aguardando aceite)',
  em_execucao: 'Em execu????o',
  pausada: 'Pausada',
  concluida: 'Conclu??da',
  cancelada: 'Cancelada',
}

export const MISSAO_ATIVA: readonly StatusMissao[] = ['aguardando', 'convocada', 'em_execucao', 'pausada']
/** Status em que a miss??o est?? com algu??m (a pessoa n??o recebe outra). */
export const MISSAO_COM_OPERADOR: readonly StatusMissao[] = ['convocada', 'em_execucao', 'pausada']

export type PausaMissao = { inicio: string; fim: string | null; motivo: string; observacao: string | null }
export type ErroLeitura = { em: string; tipo: 'endereco' | 'produto' | 'quantidade'; valor: string; requisicaoId: string }
export type RecusaMissao = { pessoaId: string; pessoaNome: string; motivo: string; em: string; automatica: boolean }

export type MetasSeparacao = {
  /** Tempo fixo da miss??o (deslocamento at?? a ??rea, pegar carrinho), em segundos. */
  tempoBaseSeg: number
  /** Tempo por item (linha do pedido), em segundos. */
  tempoPorItemSeg: number
  /** Tempo por unidade bipada, em segundos. */
  tempoPorUnidadeSeg: number
  /** Prazo para o operador aceitar a convoca????o, em segundos. */
  prazoAceiteSeg: number
  /** A cada tantos minutos na fila a miss??o sobe um n??vel de prioridade (0 = n??o sobe). */
  envelhecimentoMin: number
  /** Miss??o na fila h?? mais que isto vira alerta no painel, em minutos. */
  esperaMaxMin: number
  /** Coletor sem sinal h?? mais que isto, com miss??o aberta, vira alerta, em minutos. */
  semSinalMin: number
  /** Separa????o em lote: at?? quantos pedidos pequenos v??o juntos numa miss??o (1 = desligado). */
  loteMaxPedidos: number
  /** Pedido "pequeno" para o lote: at?? quantos itens (linhas). */
  loteMaxItens: number
  /** Confer??ncia por outra pessoa antes de liberar o pedido. */
  exigirConferencia: boolean
  /** ??reas de expedi????o (etiquetas) onde o operador deixa a separa????o; vazio = texto livre. */
  areasExpedicao: string[]
}

export const METAS_PADRAO: MetasSeparacao = {
  tempoBaseSeg: 60,
  tempoPorItemSeg: 45,
  tempoPorUnidadeSeg: 3,
  prazoAceiteSeg: 90,
  envelhecimentoMin: 15,
  esperaMaxMin: 10,
  semSinalMin: 3,
  loteMaxPedidos: 1,
  loteMaxItens: 3,
  exigirConferencia: false,
  areasExpedicao: [],
}

/** Campos num??ricos das metas: r??tulo, m??nimo, m??ximo e unidade (para validar e montar o formul??rio). */
export const CAMPOS_NUMERICOS_METAS: { campo: keyof MetasSeparacao; rotulo: string; min: number; max: number; unidade: string }[] = [
  { campo: 'tempoBaseSeg', rotulo: 'Tempo base da miss??o', min: 0, max: 3600, unidade: 's' },
  { campo: 'tempoPorItemSeg', rotulo: 'Tempo por item/linha', min: 1, max: 3600, unidade: 's' },
  { campo: 'tempoPorUnidadeSeg', rotulo: 'Tempo por unidade', min: 0, max: 600, unidade: 's' },
  { campo: 'prazoAceiteSeg', rotulo: 'Prazo para aceitar a convoca????o', min: 15, max: 1800, unidade: 's' },
  { campo: 'envelhecimentoMin', rotulo: 'Subir prioridade a cada (0 = n??o sobe)', min: 0, max: 240, unidade: 'min' },
  { campo: 'esperaMaxMin', rotulo: 'Alerta de miss??o parada na fila', min: 1, max: 240, unidade: 'min' },
  { campo: 'semSinalMin', rotulo: 'Alerta de coletor sem sinal', min: 1, max: 60, unidade: 'min' },
  { campo: 'loteMaxPedidos', rotulo: 'Pedidos por miss??o em lote (1 = desligado)', min: 1, max: 6, unidade: 'pedidos' },
  { campo: 'loteMaxItens', rotulo: 'Itens de um pedido pequeno (lote)', min: 1, max: 20, unidade: 'itens' },
]

export const MOTIVOS_PAUSA = ['Banheiro', 'Refei????o', 'Problema no coletor', 'Chamado pelo supervisor', 'Produto avariado', 'Outro'] as const
export const MOTIVOS_RECUSA = ['Em outra tarefa', 'Saindo do turno', 'Problema no coletor', 'N??o tenho acesso ?? ??rea', 'Outro'] as const
export const MOTIVOS_FALTA = ['N??o encontrei no endere??o', 'Quantidade menor que a pedida', 'Produto avariado', 'Endere??o bloqueado/inacess??vel'] as const

/** Letras das caixas/sacolas de cada pedido numa miss??o em lote. */
export const LETRAS_LOTE = ['A', 'B', 'C', 'D', 'E', 'F'] as const

/** Leitura feita com leitor (rajada r??pida de teclas) ou digitada ?? m??o? */
export function leituraFoiDigitada(intervalosMs: readonly number[], colado: boolean): boolean {
  if (colado) return true
  if (intervalosMs.length < 3) return true
  const media = intervalosMs.reduce((s, x) => s + x, 0) / intervalosMs.length
  return media > 40
}

/** Prioridade efetiva: sobe um n??vel a cada `envelhecimentoMin` na fila (nunca abaixo de 1). */
export function prioridadeEfetiva(prioridade: number, desdeIso: string | null | undefined, envelhecimentoMin: number, agora: Date = new Date()): number {
  const base = Number(prioridade) || 3
  const desde = desdeIso ? new Date(desdeIso).getTime() : NaN
  if (!envelhecimentoMin || !Number.isFinite(desde)) return base
  const minutos = Math.max(0, (agora.getTime() - desde) / 60_000)
  return Math.max(1, base - Math.floor(minutos / envelhecimentoMin))
}

/** Quantidade com at?? 3 casas, sem lixo de ponto flutuante. */
export function arredQtd(v: number): number {
  return Math.round(v * 1000) / 1000
}

export function formatarQtd(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '???'
  return v.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
}

/** Presen??a no coletor: quem chamou a fila h?? menos que isto est?? dispon??vel. */
export const PRESENCA_VALIDA_MS = 20_000
/** Quem recusou (ou deixou expirar) n??o recebe a mesma miss??o por este tempo. */
export const BLOQUEIO_APOS_RECUSA_MS = 5 * 60_000

export function validarMetas(m: Partial<MetasSeparacao>): { erro: string } | { metas: MetasSeparacao } {
  const metas: MetasSeparacao = { ...METAS_PADRAO, ...m }
  for (const { campo, rotulo, min, max, unidade } of CAMPOS_NUMERICOS_METAS) {
    const v = Number(metas[campo])
    if (!Number.isFinite(v) || v < min || v > max) return { erro: `${rotulo}: informe de ${min} a ${max} ${unidade}.` }
    ;(metas as Record<string, unknown>)[campo] = Math.round(v)
  }
  metas.exigirConferencia = metas.exigirConferencia === true
  const areas = Array.isArray(metas.areasExpedicao)
    ? metas.areasExpedicao
    : String(metas.areasExpedicao ?? '').split(/[,;\n]/)
  metas.areasExpedicao = [...new Set(areas.map((a) => String(a).trim().toUpperCase()).filter(Boolean))].slice(0, 50)
  return { metas }
}

/** Meta de tempo da miss??o, em segundos. */
export function metaDaMissaoSeg(metas: MetasSeparacao, itens: number, unidades: number): number {
  return Math.round(metas.tempoBaseSeg + metas.tempoPorItemSeg * itens + metas.tempoPorUnidadeSeg * unidades)
}

/** Ordem do caminho: endere??o crescente (A-01-02 antes de A-01-10); itens sem endere??o por ??ltimo. */
export function compararEnderecos(a: string | null | undefined, b: string | null | undefined): number {
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  return a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' })
}

const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : NaN)

/** Segundos parados em pausa (a pausa aberta conta at?? `agora`). */
export function segundosPausados(pausas: readonly PausaMissao[] | null | undefined, agora: Date = new Date()): number {
  let total = 0
  for (const p of pausas ?? []) {
    const ini = ms(p.inicio)
    const fim = p.fim ? ms(p.fim) : agora.getTime()
    if (Number.isFinite(ini) && Number.isFinite(fim) && fim > ini) total += (fim - ini) / 1000
  }
  return Math.round(total)
}

/** Tempo l??quido da miss??o (aceite ??? conclus??o, sem as pausas), em segundos. */
export function tempoLiquidoSeg(
  m: { aceitaEm?: string | null; concluidaEm?: string | null; pausas?: readonly PausaMissao[] | null; tempoAnteriorSeg?: number | null },
  agora: Date = new Date()
): number | null {
  // Miss??o trocada de m??os: soma o tempo de quem estava com ela antes.
  const anterior = Math.max(0, Number(m.tempoAnteriorSeg) || 0)
  const ini = ms(m.aceitaEm)
  if (!Number.isFinite(ini)) return anterior > 0 ? anterior : null
  const fim = m.concluidaEm ? ms(m.concluidaEm) : agora.getTime()
  if (!Number.isFinite(fim) || fim < ini) return null
  return anterior + Math.max(0, Math.round((fim - ini) / 1000) - segundosPausados(m.pausas, m.concluidaEm ? new Date(m.concluidaEm) : agora))
}

/** "1 h 05 min", "12 min 05 s", "40 s". */
export function formatarDuracao(seg: number | null | undefined): string {
  if (seg == null || !Number.isFinite(seg)) return '???'
  const s = Math.max(0, Math.round(seg))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`
  if (m) return `${m} min ${String(r).padStart(2, '0')} s`
  return `${r} s`
}

/** Pedido dentro da miss??o (em lote h?? v??rios; cada um vai numa caixa com uma letra). */
export type PedidoDaMissao = { id: string | null; numero: number | string | null; clienteNome: string | null; letra: string }

/** Item que o operador n??o achou (falta na separa????o), aguardando decis??o do supervisor. */
export type FaltaMissao = {
  requisicaoId: string
  produtoNome: string
  endereco: string | null
  pedida: number
  separada: number
  motivo: string
  em: string
  pessoaNome: string
  /** Requisi????o de invent??rio criada para contar o endere??o. */
  inventarioRequisicaoId: string | null
  resolucao: null | { tipo: 'separar_de_novo' | 'liberar_com_separado'; por: string; em: string; observacao: string | null }
}

/** Troca de operador feita pelo supervisor (devolver ?? fila ou passar para outra pessoa). */
export type ReatribuicaoMissao = { de: string | null; para: string | null; motivo: string; por: string; em: string }

export type StatusConferencia = 'pendente' | 'em_andamento' | 'aprovada' | 'divergente' | 'liberada_com_divergencia'

/** Confer??ncia ??s cegas por outra pessoa, depois da separa????o. */
export type ConferenciaMissao = {
  status: StatusConferencia
  conferenteId: string | null
  conferenteNome: string | null
  iniciadaEm: string | null
  finalizadaEm: string | null
  /** Contado por produto (??s cegas: a tela do conferente n??o mostra o esperado). */
  contado: Record<string, number>
  divergencias: { produtoId: string; produtoNome: string; separado: number; conferido: number }[]
  liberacao: null | { por: string; motivo: string; em: string }
  /** Preenchido quando quem separou conferiu por ser a ??nica pessoa trabalhando no dia. */
  conferidaPorQuemSeparou?: { motivo: string; em: string } | null
}

export const ROTULO_STATUS_CONFERENCIA: Record<StatusConferencia, string> = {
  pendente: 'Aguardando confer??ncia',
  em_andamento: 'Em confer??ncia',
  aprovada: 'Conferida',
  divergente: 'Divergente ??? recontar ou liberar',
  liberada_com_divergencia: 'Liberada com diverg??ncia',
}

/** Miss??o como fica gravada (cole????o missoesSeparacao). */
export type MissaoRegistro = {
  id: string
  numero: number
  status: StatusMissao
  pedidoVendaId: string | null
  pedidoVendaNumero: number | string | null
  clienteNome: string | null
  modalidade: string | null
  prioridade: number
  /** Pedidos da miss??o (lote). Sem o campo, ?? s?? o pedido de pedidoVendaId. */
  pedidos?: PedidoDaMissao[]
  requisicaoIds: string[]
  /** Leituras de produto certas (a de endere??o n??o entra na precis??o). */
  leiturasProduto?: number
  /** Leituras digitadas ?? m??o (sem leitor). */
  leiturasDigitadas?: number
  faltas?: FaltaMissao[]
  reatribuicoes?: ReatribuicaoMissao[]
  /** Tempo de operadores anteriores (antes de o supervisor trocar), em segundos. */
  tempoAnteriorSeg?: number
  /** Desde quando est?? na fila (a prioridade sobe com a espera). */
  naFilaDesde?: string
  /** Pausada pelo sistema para a pessoa atender uma tarefa cr??tica (id do pedido de interrup????o). */
  interrompidaPor?: string | null
  volumes?: number | null
  areaExpedicao?: string | null
  conferencia?: ConferenciaMissao | null
  responsavelId: string | null
  responsavelNome: string | null
  convocadaEm: string | null
  prazoAceiteEm: string | null
  aceitaEm: string | null
  concluidaEm: string | null
  canceladaEm?: string | null
  pausas: PausaMissao[]
  recusas: RecusaMissao[]
  erros: ErroLeitura[]
  /** Leituras certas (endere??o conferido ou unidade bipada). */
  leiturasCertas: number
  /** Itens e unidades da miss??o quando conclu??da (para os indicadores). */
  itens?: number
  unidades?: number
  metaSeg?: number | null
  tempoLiquidoSeg?: number | null
  noPrazo?: boolean | null
  createdAt: string
  updatedAt: string
}

export type IndicadoresSeparacao = {
  missoes: number
  itens: number
  unidades: number
  tempoLiquidoSeg: number
  tempoPausaSeg: number
  itensPorHora: number | null
  unidadesPorHora: number | null
  /** % das miss??es conclu??das dentro da meta. */
  noPrazoPct: number | null
  /** % de leituras de produto certas (erro de produto ou de quantidade derruba). */
  precisaoPct: number | null
  erros: number
  /** Endere??o errado bipado (fica ?? parte da precis??o de produto). */
  errosEndereco: number
  /** % das leituras de produto feitas digitando, sem leitor. */
  digitadasPct: number | null
  faltas: number
  /** Confer??ncias com diverg??ncia nas miss??es desta pessoa. */
  divergenciasConferencia: number
  recusas: number
  expiradas: number
  /** Tempo m??dio entre a convoca????o e o aceite. */
  tempoMedioAceiteSeg: number | null
}

const arred1 = (v: number) => Math.round(v * 10) / 10

/** Data local (AAAA-MM-DD) de um instante ISO. */
export function dataLocalDe(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : hojeLocal(d)
}

/**
 * Indicadores de um conjunto de miss??es no per??odo [de, ate] (datas locais).
 * `pessoaId` filtra quem executou (e, nas recusas, quem recusou).
 */
export function calcularIndicadores(
  missoes: readonly MissaoRegistro[],
  periodo: { de: string; ate: string },
  pessoaId?: string
): IndicadoresSeparacao {
  const dentro = (iso: string | null | undefined) => {
    const d = dataLocalDe(iso)
    return !!d && d >= periodo.de && d <= periodo.ate
  }
  const concluidas = missoes.filter((m) => m.status === 'concluida' && dentro(m.concluidaEm) && (!pessoaId || m.responsavelId === pessoaId))
  let itens = 0
  let unidades = 0
  let tempo = 0
  let pausa = 0
  let comMeta = 0
  let noPrazo = 0
  let erros = 0
  let errosEndereco = 0
  let certas = 0
  let digitadas = 0
  let faltas = 0
  let divergencias = 0
  const aceites: number[] = []
  for (const m of concluidas) {
    itens += Number(m.itens) || 0
    unidades += Number(m.unidades) || 0
    tempo += Number(m.tempoLiquidoSeg) || 0
    pausa += segundosPausados(m.pausas, new Date(m.concluidaEm ?? Date.now()))
    if (m.noPrazo != null) {
      comMeta++
      if (m.noPrazo) noPrazo++
    }
    const lista = m.erros ?? []
    if (m.leiturasProduto != null) {
      // Miss??es novas: a precis??o ?? s?? das leituras de produto.
      errosEndereco += lista.filter((e) => e.tipo === 'endereco').length
      erros += lista.filter((e) => e.tipo !== 'endereco').length
      certas += Number(m.leiturasProduto) || 0
    } else {
      erros += lista.length
      certas += Number(m.leiturasCertas) || 0
    }
    digitadas += Number(m.leiturasDigitadas) || 0
    faltas += (m.faltas ?? []).length
    if (m.conferencia && ['divergente', 'liberada_com_divergencia'].includes(m.conferencia.status)) divergencias++
    const a = ms(m.aceitaEm) - ms(m.convocadaEm)
    if (Number.isFinite(a) && a >= 0) aceites.push(a / 1000)
  }
  let recusas = 0
  let expiradas = 0
  for (const m of missoes) {
    for (const r of m.recusas ?? []) {
      if (!dentro(r.em) || (pessoaId && r.pessoaId !== pessoaId)) continue
      if (r.automatica) expiradas++
      else recusas++
    }
  }
  const horas = tempo / 3600
  const leituras = certas + erros
  return {
    missoes: concluidas.length,
    itens,
    unidades,
    tempoLiquidoSeg: tempo,
    tempoPausaSeg: pausa,
    itensPorHora: horas > 0 ? arred1(itens / horas) : null,
    unidadesPorHora: horas > 0 ? arred1(unidades / horas) : null,
    noPrazoPct: comMeta ? arred1((noPrazo / comMeta) * 100) : null,
    precisaoPct: leituras ? arred1((certas / leituras) * 100) : null,
    erros,
    errosEndereco,
    digitadasPct: certas ? arred1((Math.min(digitadas, certas) / certas) * 100) : null,
    faltas,
    divergenciasConferencia: divergencias,
    recusas,
    expiradas,
    tempoMedioAceiteSeg: aceites.length ? Math.round(aceites.reduce((s, x) => s + x, 0) / aceites.length) : null,
  }
}
