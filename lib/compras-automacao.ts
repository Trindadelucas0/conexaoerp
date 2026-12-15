/**
 * Limite e metas de compras calculados a partir dos dados do sistema (Configura????es ??? Compras).
 *
 * LIMITE (Open-to-Buy, a f??rmula de or??amento de compras do varejo), por m??s:
 *    custo das vendas previstas (CMV)
 *  + estoque final desejado (CMV por dia ?? cobertura alvo)
 *  ??? estoque inicial (hoje, a custo; nos meses seguintes, o estoque desejado do m??s anterior)
 *  ??? o que j?? est?? a receber (pedidos de compra em aberto; s?? no m??s atual)
 *  CMV previsto = m??dia dos ??ltimos meses fechados ?? (1 + crescimento) ?? sazonalidade
 *  (sazonalidade = mesmo m??s do ano anterior ?? m??dia dos 12 meses, quando h?? 12 meses de hist??rico).
 *  Limite por marca = participa????o da marca no CMV ?? limite do m??s (marcas com 10% ou mais).
 *
 * METAS (do pr??prio hist??rico, com meta de melhoria):
 *  - Prazo m??dio de pagamento ??? o maior entre o hist??rico e o prazo m??dio de recebimento das
 *    vendas (pagar depois de receber protege o caixa).
 *  - Desconto m??dio ??? hist??rico ?? (1 + melhoria).
 *  - Cobertura ??? cobertura alvo; giro ??? 365 ?? cobertura alvo.
 *  - Concentra????o no maior fornecedor ??? hist??rico ??? 5 pontos (m??nimo 30%; sem hist??rico, 50%).
 *  - Compras sobre vendas ??? participa????o do custo nas vendas + 5 pontos.
 *  - Volume por fornecedor ??? m??dia mensal comprada (fornecedores com 10% ou mais das compras).
 */
import type { LimiteMarca, MetaVolumeFornecedor, MetasCompras } from '@/lib/compras-gestao'

export type ParametrosAutomacao = {
  /** Meses fechados de hist??rico (3, 6 ou 12). */
  mesesHistorico: number
  /** % de crescimento esperado das vendas. */
  crescimento: number
  /** Dias de estoque que se quer ter no fim de cada m??s. */
  coberturaAlvoDias: number
  /** % de melhoria esperada na negocia????o (desconto). */
  melhoriaNegociacao: number
  /** Gera tamb??m limites por marca. */
  limitesPorMarca: boolean
}

export const PARAMETROS_AUTOMACAO_PADRAO: ParametrosAutomacao = {
  mesesHistorico: 3,
  crescimento: 0,
  coberturaAlvoDias: 45,
  melhoriaNegociacao: 10,
  limitesPorMarca: true,
}

/** Hist??rico mensal ("AAAA-MM" ??? valor) e fotografia de hoje, montados pelo servidor. */
export type DadosAutomacao = {
  /** Custo das vendas (quantidade ?? custo) por m??s. */
  cmvPorMes: Record<string, number>
  faturamentoPorMes: Record<string, number>
  comprasPorMes: Record<string, number>
  /** CMV por marca no per??odo do hist??rico. */
  cmvPorMarca: Record<string, number>
  /** Compras por fornecedor no per??odo do hist??rico. */
  comprasPorFornecedor: { fornecedorId: string; fornecedorNome: string; valor: number }[]
  /** M??dia ponderada no hist??rico (null = sem dados). */
  prazoMedioPagamento: number | null
  prazoMedioRecebimento: number | null
  descontoMedio: number | null
  /** Maior participa????o de um fornecedor nas compras do hist??rico (%). */
  concentracaoMaior: number | null
  valorEstoqueHoje: number
  aReceber: number
}

export type LinhaMemoria = { rotulo: string; valor: string; explicacao: string }

export type PropostaAutomatica = {
  limitesPorMes: Record<string, number>
  limiteMensalPadrao: number | null
  limitesMarca: LimiteMarca[]
  metas: MetasCompras
  metasVolumeFornecedor: MetaVolumeFornecedor[]
  memoria: LinhaMemoria[]
  avisos: string[]
}

const arred = (v: number) => Math.round(v * 100) / 100
const arredCentena = (v: number) => Math.max(0, Math.round(v / 100) * 100)
const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function mesesAntes(competencia: string, n: number): string[] {
  const [a, m] = competencia.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(a, m - 2 - i, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
}

export function mesesDepois(competencia: string, n: number): string[] {
  const [a, m] = competencia.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(a, m - 1 + i, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
}

const diasNoMes = (competencia: string) => {
  const [a, m] = competencia.split('-').map(Number)
  return new Date(a, m, 0).getDate()
}

/** Fator de sazonalidade do m??s: mesmo m??s do ano anterior ?? m??dia dos 12 meses (precisa de 12 meses). */
export function fatorSazonal(cmvPorMes: Record<string, number>, competencia: string, mesAtual: string): number {
  const ultimos12 = mesesAntes(mesAtual, 12)
  if (ultimos12.some((m) => cmvPorMes[m] == null)) return 1
  const media = ultimos12.reduce((s, m) => s + (cmvPorMes[m] ?? 0), 0) / 12
  const [a, mm] = competencia.split('-').map(Number)
  const anoAnterior = `${a - 1}-${String(mm).padStart(2, '0')}`
  const valor = cmvPorMes[anoAnterior]
  if (!media || valor == null) return 1
  // Limita entre 0,5 e 2 para um m??s at??pico n??o distorcer o limite.
  return Math.min(2, Math.max(0.5, valor / media))
}

export function calcularProposta(d: DadosAutomacao, p: ParametrosAutomacao, mesAtual: string): PropostaAutomatica {
  const memoria: LinhaMemoria[] = []
  const avisos: string[] = []
  const historico = mesesAntes(mesAtual, p.mesesHistorico)
  const comDados = historico.filter((m) => (d.cmvPorMes[m] ?? 0) > 0)
  const cmvMedio = historico.reduce((s, m) => s + (d.cmvPorMes[m] ?? 0), 0) / historico.length
  const faturamentoMedio = historico.reduce((s, m) => s + (d.faturamentoPorMes[m] ?? 0), 0) / historico.length
  const comprasMedias = historico.reduce((s, m) => s + (d.comprasPorMes[m] ?? 0), 0) / historico.length
  if (comDados.length < historico.length) {
    avisos.push(`S?? ${comDados.length} de ${historico.length} meses do hist??rico t??m vendas: a proposta fica menos confi??vel. Revise antes de aplicar.`)
  }
  memoria.push({
    rotulo: 'Custo das vendas (CMV) m??dio por m??s',
    valor: moeda(cmvMedio),
    explicacao: `M??dia de ${historico.length} meses fechados (${[...historico].reverse().join(', ')}), quantidade vendida ?? pre??o de custo.`,
  })

  // ?????? Limite por m??s (12 meses a partir do atual) ??????
  const limitesPorMes: Record<string, number> = {}
  let estoqueInicial = d.valorEstoqueHoje
  for (const [i, mes] of mesesDepois(mesAtual, 12).entries()) {
    const cmvPrevisto = cmvMedio * (1 + p.crescimento / 100) * fatorSazonal(d.cmvPorMes, mes, mesAtual)
    const estoqueFinal = (cmvPrevisto / diasNoMes(mes)) * p.coberturaAlvoDias
    const aReceber = i === 0 ? d.aReceber : 0
    const limite = arredCentena(cmvPrevisto + estoqueFinal - estoqueInicial - aReceber)
    limitesPorMes[mes] = limite
    if (i === 0) {
      memoria.push({
        rotulo: `Limite de ${mes}`,
        valor: moeda(limite),
        explicacao:
          `CMV previsto ${moeda(cmvPrevisto)} + estoque final desejado ${moeda(estoqueFinal)} (${p.coberturaAlvoDias} dias) ??? estoque hoje ${moeda(estoqueInicial)} ??? a receber ${moeda(aReceber)}.` +
          (limite === 0 ? ' Ficou zero: o estoque atual j?? cobre o m??s (excesso de estoque).' : ''),
      })
    }
    estoqueInicial = estoqueFinal
  }
  const proximos = Object.values(limitesPorMes).slice(1)
  const limiteMensalPadrao = proximos.length ? arredCentena(proximos.reduce((s, v) => s + v, 0) / proximos.length) : null
  memoria.push({
    rotulo: 'Limite dos meses seguintes',
    valor: `${moeda(Math.min(...proximos))} a ${moeda(Math.max(...proximos))}`,
    explicacao: 'Com o estoque j?? no n??vel desejado: CMV previsto do m??s (com sazonalidade, se houver 12 meses de hist??rico).',
  })

  // ?????? Limite por marca (participa????o no CMV) ??????
  const limitesMarca: LimiteMarca[] = []
  const totalCmvMarcas = Object.values(d.cmvPorMarca).reduce((s, v) => s + v, 0)
  // Base: o limite do m??s atual; se ele zerou (excesso de estoque), o dos meses seguintes.
  const limiteAtual = (limitesPorMes[mesAtual] ?? 0) > 0 ? limitesPorMes[mesAtual] : limiteMensalPadrao ?? 0
  if (p.limitesPorMarca && totalCmvMarcas > 0 && limiteAtual > 0) {
    for (const [marca, cmv] of Object.entries(d.cmvPorMarca).sort((a, b) => b[1] - a[1])) {
      const participacao = cmv / totalCmvMarcas
      if (participacao < 0.1) continue
      // Folga de 20% sobre a participa????o, para n??o travar a compra de oportunidade.
      limitesMarca.push({ marca, valorMensal: arredCentena(limiteAtual * participacao * 1.2) || 100 })
    }
    if (limitesMarca.length) {
      memoria.push({
        rotulo: 'Limite por marca',
        valor: `${limitesMarca.length} marca(s)`,
        explicacao: `Participa????o da marca no CMV ?? limite mensal (${moeda(limiteAtual)}), com 20% de folga. S?? marcas com 10% ou mais do CMV.`,
      })
    }
  }

  // ?????? Metas ??????
  const cobertura = Math.max(1, Math.round(p.coberturaAlvoDias))
  const prazoMeta = d.prazoMedioPagamento == null && d.prazoMedioRecebimento == null ? null : Math.round(Math.max(d.prazoMedioPagamento ?? 0, d.prazoMedioRecebimento ?? 0))
  // Sem desconto no hist??rico, "melhorar" zero continua zero: fica sem meta (defina ?? m??o).
  const descontoMeta = d.descontoMedio == null || d.descontoMedio <= 0 ? null : arred(Math.min(100, d.descontoMedio * (1 + p.melhoriaNegociacao / 100)))
  const concentracaoMeta = d.concentracaoMaior == null ? 50 : Math.round(Math.max(30, Math.min(100, d.concentracaoMaior - 5)))
  const custoSobreVendas = faturamentoMedio > 0 ? (cmvMedio / faturamentoMedio) * 100 : null
  const metas: MetasCompras = {
    prazoMedioPagamentoMin: prazoMeta,
    descontoMedioMin: descontoMeta,
    giroEstoqueMin: arred(365 / cobertura),
    coberturaEstoqueMax: cobertura,
    concentracaoFornecedorMax: concentracaoMeta,
    comprasSobreVendasMax: custoSobreVendas == null ? null : Math.min(100, Math.round(custoSobreVendas + 5)),
  }
  memoria.push(
    {
      rotulo: 'Meta de prazo m??dio de pagamento',
      valor: prazoMeta == null ? 'sem dados' : `??? ${prazoMeta} dias`,
      explicacao: `Maior entre o prazo pago hoje (${d.prazoMedioPagamento ?? '???'} dias) e o prazo que voc?? d?? aos clientes (${d.prazoMedioRecebimento ?? '???'} dias).`,
    },
    {
      rotulo: 'Meta de desconto m??dio',
      valor: descontoMeta == null ? 'sem meta' : `??? ${descontoMeta.toLocaleString('pt-BR')}%`,
      explicacao:
        descontoMeta == null
          ? 'Os pedidos do hist??rico n??o tiveram desconto: defina a meta ?? m??o (refer??ncia de mercado: 2% a 5%).'
          : `Desconto do hist??rico (${d.descontoMedio}%) + ${p.melhoriaNegociacao}% de melhoria.`,
    },
    { rotulo: 'Metas de cobertura e giro', valor: `??? ${cobertura} dias ?? ??? ${metas.giroEstoqueMin} vezes/ano`, explicacao: 'Cobertura alvo informada; giro = 365 ?? cobertura.' },
    {
      rotulo: 'Meta de concentra????o no maior fornecedor',
      valor: `??? ${concentracaoMeta}%`,
      explicacao: d.concentracaoMaior == null ? 'Sem hist??rico de compras: refer??ncia de mercado de 50%.' : `Hist??rico ${d.concentracaoMaior}% ??? 5 pontos (redu????o gradual; m??nimo 30%).`,
    },
    {
      rotulo: 'Meta de compras sobre vendas',
      valor: metas.comprasSobreVendasMax == null ? 'sem dados' : `??? ${metas.comprasSobreVendasMax}%`,
      explicacao: custoSobreVendas == null ? 'Sem vendas no hist??rico.' : `O custo ?? ${arred(custoSobreVendas)}% das vendas; meta com 5 pontos de folga. Compras m??dias hoje: ${moeda(comprasMedias)}/m??s.`,
    }
  )

  // ?????? Volume por fornecedor ??????
  const totalFornecedores = d.comprasPorFornecedor.reduce((s, f) => s + f.valor, 0)
  const metasVolumeFornecedor: MetaVolumeFornecedor[] = d.comprasPorFornecedor
    .filter((f) => totalFornecedores > 0 && f.valor / totalFornecedores >= 0.1)
    .sort((a, b) => b.valor - a.valor)
    .map((f) => ({ fornecedorId: f.fornecedorId, fornecedorNome: f.fornecedorNome, valorMensal: arredCentena((f.valor / historico.length) * (1 + p.crescimento / 100)) || 100 }))
  if (metasVolumeFornecedor.length) {
    memoria.push({
      rotulo: 'Meta de volume por fornecedor',
      valor: `${metasVolumeFornecedor.length} fornecedor(es)`,
      explicacao: 'M??dia mensal comprada no hist??rico (com o crescimento). S?? fornecedores com 10% ou mais das compras.',
    })
  }

  return { limitesPorMes, limiteMensalPadrao, limitesMarca, metas, metasVolumeFornecedor, memoria, avisos }
}

export function validarParametrosAutomacao(p: Partial<ParametrosAutomacao>): { parametros: ParametrosAutomacao; erro: string } {
  const r = { ...PARAMETROS_AUTOMACAO_PADRAO, ...p }
  const n = (v: unknown) => Number(String(v).replace(',', '.'))
  const parametros: ParametrosAutomacao = {
    mesesHistorico: n(r.mesesHistorico),
    crescimento: n(r.crescimento),
    coberturaAlvoDias: n(r.coberturaAlvoDias),
    melhoriaNegociacao: n(r.melhoriaNegociacao),
    limitesPorMarca: r.limitesPorMarca !== false,
  }
  if (![3, 6, 12].includes(parametros.mesesHistorico)) return { parametros, erro: 'Hist??rico: 3, 6 ou 12 meses.' }
  if (!Number.isFinite(parametros.crescimento) || parametros.crescimento < -90 || parametros.crescimento > 300) return { parametros, erro: 'Crescimento: de ???90% a 300%.' }
  if (!Number.isFinite(parametros.coberturaAlvoDias) || parametros.coberturaAlvoDias < 1 || parametros.coberturaAlvoDias > 365) return { parametros, erro: 'Cobertura alvo: de 1 a 365 dias.' }
  if (!Number.isFinite(parametros.melhoriaNegociacao) || parametros.melhoriaNegociacao < 0 || parametros.melhoriaNegociacao > 100) return { parametros, erro: 'Melhoria na negocia????o: de 0% a 100%.' }
  return { parametros, erro: '' }
}
