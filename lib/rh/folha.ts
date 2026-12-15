/**
 * Regras de sal??rio, comiss??o e c??lculo do contracheque (CLT).
 *
 * Valores legais (sal??rio m??nimo, INSS, IRRF) ficam em ConfigFolha e s??o edit??veis
 * na tela Sal??rios ??? mudam todo ano e precisam ser conferidos.
 *
 * O contracheque aplica: horas extras 50% (dia ??til) e 100% (folga) ??? art. 59 e
 * art. 7?? XVI da CF; adicional noturno 20% com hora reduzida de 52min30s (art. 73);
 * DSR sobre as vari??veis (Lei 605/1949, S??mula 172 do TST) e perda do DSR da semana
 * com falta injustificada; insalubridade sobre o sal??rio m??nimo (art. 192) ou
 * periculosidade de 30% do sal??rio (art. 193); INSS progressivo; IRRF com dependentes,
 * desconto simplificado e o redutor da Lei 15.270/2025; vale-transporte at?? 6% do
 * sal??rio (Lei 7.418/1985); FGTS de 8% (s?? informativo: ?? encargo da empresa).
 * Feriados (Pessoas ??? Feriados) entram no ponto e no VA/VT, mas ainda n??o no c??lculo do DSR.
 */
import { domingosDaCompetencia, type ApuracaoMes } from './ponto'

export type FaixaInss = { ate: number | null; aliquota: number }
export type FaixaIrrf = { ate: number | null; aliquota: number; deducao: number }

export type RedutorIrrf = {
  /** At?? este rendimento mensal o imposto ?? zerado (at?? a redu????o m??xima). */
  isencaoAte: number
  reducaoMaxima: number
  /** Entre isencaoAte e reducaoAte: redu????o = constante ??? fator ?? rendimento. */
  reducaoAte: number
  constante: number
  fator: number
}

export type ConfigFolha = {
  salarioMinimo: number
  tabelaInss: FaixaInss[]
  /** Divisor da hora para extras/d??bitos (220h para 44h semanais). */
  divisorHora: number
  adicionalHoraExtra: number
  /** Hora extra em dia de descanso ou feriado (m??nimo 100%). */
  adicionalHoraExtra100: number
  /** Adicional noturno urbano (m??nimo 20%). */
  adicionalNoturno: number
  tabelaIrrf: FaixaIrrf[]
  deducaoDependenteIrrf: number
  descontoSimplificadoIrrf: number
  redutorIrrf: RedutorIrrf
  aliquotaFgts: number
  /** Desconto m??ximo do vale-transporte, em % do sal??rio base. */
  percentualValeTransporte: number
}

/** Refer??ncia 2026 ??? confira os valores vigentes (sal??rio m??nimo, INSS, IRRF) a cada janeiro. */
export const CONFIG_FOLHA_PADRAO: ConfigFolha = {
  salarioMinimo: 1621,
  tabelaInss: [
    { ate: 1621, aliquota: 7.5 },
    { ate: 2902.84, aliquota: 9 },
    { ate: 4354.27, aliquota: 12 },
    { ate: 8475.55, aliquota: 14 },
  ],
  divisorHora: 220,
  adicionalHoraExtra: 50,
  adicionalHoraExtra100: 100,
  adicionalNoturno: 20,
  tabelaIrrf: [
    { ate: 2428.8, aliquota: 0, deducao: 0 },
    { ate: 2826.65, aliquota: 7.5, deducao: 182.16 },
    { ate: 3751.05, aliquota: 15, deducao: 394.16 },
    { ate: 4664.68, aliquota: 22.5, deducao: 675.49 },
    { ate: null, aliquota: 27.5, deducao: 908.73 },
  ],
  deducaoDependenteIrrf: 189.59,
  descontoSimplificadoIrrf: 607.2,
  redutorIrrf: { isencaoAte: 5000, reducaoMaxima: 312.89, reducaoAte: 7350, constante: 978.62, fator: 0.133145 },
  aliquotaFgts: 8,
  percentualValeTransporte: 6,
}

/** Mescla o que foi salvo com o padr??o (configura????es antigas n??o t??m os campos novos). */
export function completarConfigFolha(salva: Partial<ConfigFolha> | null | undefined): ConfigFolha {
  const c = { ...CONFIG_FOLHA_PADRAO, ...(salva ?? {}) }
  c.redutorIrrf = { ...CONFIG_FOLHA_PADRAO.redutorIrrf, ...(salva?.redutorIrrf ?? {}) }
  if (!Array.isArray(c.tabelaIrrf) || !c.tabelaIrrf.length) c.tabelaIrrf = CONFIG_FOLHA_PADRAO.tabelaIrrf
  return c
}

export type TipoBaseSalario = 'minimo' | 'fixo'

export type AdicionalFixo = {
  descricao: string
  valor: number
  /**
   * Entra na base do INSS? Ausente (adicionais antigos) = sim.
   * N??o: pago no contracheque fora da base (aqui FGTS e IRRF usam a mesma base, ent??o tamb??m ficam de fora).
   */
  incideInss?: boolean
}

export type RegraSalario = {
  id: string
  nome: string
  /** Cargos que usam esta regra (um cargo fica em uma regra s??). */
  cargoIds?: string[]
  /** Formato antigo (um cargo s??): ainda lido em regras j?? salvas. */
  cargoId?: string | null
  base: TipoBaseSalario
  valorFixo: number | null
  regraComissaoId: string | null
  valeAlimentacaoDia: number | null
  /**
   * Formato antigo: custo do VT por dia no cargo. N??o ?? mais usado ??? o VT ?? de cada
   * funcion??rio (trajeto aprovado em Pessoas ??? Vale-transporte).
   */
  valeTransporteDia?: number | null
  adicionais: AdicionalFixo[]
  /** Adicional de insalubridade (art. 192 da CLT), conforme laudo: % do sal??rio m??nimo. */
  insalubridade?: GrauInsalubridade
  /** Adicional de periculosidade de 30% do sal??rio (art. 193 da CLT), conforme laudo. */
  periculosidade?: boolean
  /** Quebra de caixa (quem trabalha com caixa; valor conforme a conven????o coletiva). null/ausente = n??o tem. */
  quebraCaixa?: QuebraCaixa | null
  ativo?: boolean
}

/** Quebra de caixa: % do sal??rio base ou valor fixo por m??s. */
export type QuebraCaixa = { tipo: 'percentual' | 'fixo'; valor: number }

/** Valor mensal da quebra de caixa (antes da propor????o pelos dias de contrato). */
export function valorQuebraCaixa(q: QuebraCaixa | null | undefined, salarioBase: number): number {
  if (!q || !(q.valor > 0)) return 0
  return q.tipo === 'percentual' ? (salarioBase * q.valor) / 100 : q.valor
}

/** Sal??rio base da regra (m??nimo vigente ou valor fixo). ?? o ??nico lugar onde o sal??rio ?? definido. */
export function salarioDaRegra(regra: Pick<RegraSalario, 'base' | 'valorFixo'> | null | undefined, config: Pick<ConfigFolha, 'salarioMinimo'>): number {
  if (!regra) return 0
  return regra.base === 'minimo' ? config.salarioMinimo : Number(regra.valorFixo) || 0
}

export type GrauInsalubridade = 'nao' | 'minimo' | 'medio' | 'maximo'

export const GRAUS_INSALUBRIDADE: readonly { valor: GrauInsalubridade; rotulo: string; percentual: number }[] = [
  { valor: 'nao', rotulo: 'N??o tem', percentual: 0 },
  { valor: 'minimo', rotulo: 'Grau m??nimo (10% do sal??rio m??nimo)', percentual: 10 },
  { valor: 'medio', rotulo: 'Grau m??dio (20% do sal??rio m??nimo)', percentual: 20 },
  { valor: 'maximo', rotulo: 'Grau m??ximo (40% do sal??rio m??nimo)', percentual: 40 },
]

export type ResultadoIrrf = { base: number; imposto: number; reducao: number; valor: number; simplificado: boolean }

/** IRRF mensal: a base mais favor??vel (dedu????es legais ou desconto simplificado), a tabela e o redutor. */
export function calcularIrrf(rendimento: number, inss: number, dependentes: number, config: ConfigFolha): ResultadoIrrf {
  const baseLegal = rendimento - inss - Math.max(0, dependentes) * config.deducaoDependenteIrrf
  const baseSimplificada = rendimento - config.descontoSimplificadoIrrf
  const simplificado = baseSimplificada < baseLegal
  const base = arredondar(Math.max(0, simplificado ? baseSimplificada : baseLegal))
  const faixa = config.tabelaIrrf.find((f) => f.ate == null || base <= f.ate) ?? config.tabelaIrrf[config.tabelaIrrf.length - 1]
  const imposto = arredondar(Math.max(0, base * (faixa.aliquota / 100) - faixa.deducao))
  const r = config.redutorIrrf
  let reducao = 0
  if (rendimento <= r.isencaoAte) reducao = r.reducaoMaxima
  else if (rendimento <= r.reducaoAte) reducao = Math.max(0, r.constante - r.fator * rendimento)
  reducao = arredondar(Math.min(imposto, reducao))
  return { base, imposto, reducao, valor: arredondar(imposto - reducao), simplificado }
}

export type FaixaComissao = { ate: number | null; percentual: number }

export type RegraComissao = {
  id: string
  nome: string
  tipo: 'percentual' | 'faixas'
  percentual: number | null
  /** Faixas progressivas por valor vendido no m??s: cada faixa paga o seu % sobre a parte dela. */
  faixas: FaixaComissao[]
  ativo?: boolean
}

/** Cargos da regra (aceita o formato antigo, com um cargo s??). */
export function cargosDaRegra(r: Pick<RegraSalario, 'cargoIds' | 'cargoId'>): string[] {
  if (Array.isArray(r.cargoIds) && r.cargoIds.length) return r.cargoIds
  return r.cargoId ? [r.cargoId] : []
}

/** Regra de sal??rio ativa do cargo. */
export function regraDoCargo<T extends Pick<RegraSalario, 'cargoIds' | 'cargoId' | 'ativo'>>(regras: T[], cargoId: string | null | undefined): T | null {
  if (!cargoId) return null
  return regras.find((r) => r.ativo !== false && cargosDaRegra(r).includes(cargoId)) ?? null
}

export const arredondar = (v: number) => Math.round(v * 100) / 100

export function formatarMoeda(valor: number | null | undefined): string {
  return (valor ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** "1.234,56" / "1234,5" / "R$ 10" ??? n??mero; vazio ??? null; inv??lido ??? NaN. */
export function interpretarValor(texto: string): number | null {
  const limpo = String(texto ?? '').replace(/R\$\s*/i, '').replace(/\s/g, '')
  if (!limpo) return null
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(limpo)) return NaN
  if (/^\d+\.\d{1,2}$/.test(limpo)) return Number(limpo)
  return Number(limpo.replace(/\./g, '').replace(',', '.'))
}

export function formatarValor(valor: number | null | undefined): string {
  if (valor == null || Number.isNaN(valor)) return ''
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** INSS progressivo: cada faixa paga a sua al??quota sobre a parte do sal??rio dentro dela. */
export function calcularInss(base: number, tabela: FaixaInss[]): number {
  let anterior = 0
  let total = 0
  for (const faixa of tabela) {
    const limite = faixa.ate ?? Infinity
    if (base <= anterior) break
    const parte = Math.min(base, limite) - anterior
    total += parte * (faixa.aliquota / 100)
    anterior = limite
  }
  return arredondar(total)
}

export function calcularComissao(regra: RegraComissao | null | undefined, vendas: number): number {
  if (!regra || vendas <= 0) return 0
  if (regra.tipo === 'percentual') return arredondar(vendas * ((regra.percentual ?? 0) / 100))
  let anterior = 0
  let total = 0
  for (const f of regra.faixas) {
    const limite = f.ate ?? Infinity
    if (vendas <= anterior) break
    total += (Math.min(vendas, limite) - anterior) * (f.percentual / 100)
    anterior = limite
  }
  return arredondar(total)
}

export function descreverRegraComissao(r: RegraComissao): string {
  if (r.tipo === 'percentual') return `${(r.percentual ?? 0).toLocaleString('pt-BR')}% sobre o vendido`
  return r.faixas
    .map((f, i) => {
      const de = i === 0 ? 0 : r.faixas[i - 1].ate ?? 0
      return f.ate == null
        ? `acima de ${formatarMoeda(de)}: ${f.percentual}%`
        : `at?? ${formatarMoeda(f.ate)}: ${f.percentual}%`
    })
    .join(' ?? ')
}

export function descreverRegraSalario(
  r: RegraSalario,
  config: Pick<ConfigFolha, 'salarioMinimo'>,
  comissoes: { id: string; nome: string }[]
): string {
  const partes = [r.base === 'minimo' ? `M??nimo (${formatarMoeda(config.salarioMinimo)})` : formatarMoeda(r.valorFixo)]
  const comissao = comissoes.find((c) => c.id === r.regraComissaoId)
  if (comissao) partes.push(`Comiss??o ${comissao.nome}`)
  if (r.valeAlimentacaoDia) partes.push(`V.A. ${formatarMoeda(r.valeAlimentacaoDia)}/dia`)
  const grau = GRAUS_INSALUBRIDADE.find((g) => g.valor === r.insalubridade)
  if (grau && grau.percentual) partes.push(`Insalubridade ${grau.percentual}%`)
  if (r.periculosidade) partes.push('Periculosidade 30%')
  if (r.quebraCaixa && r.quebraCaixa.valor > 0) {
    partes.push(`Quebra de caixa ${r.quebraCaixa.tipo === 'percentual' ? `${r.quebraCaixa.valor.toLocaleString('pt-BR')}%` : formatarMoeda(r.quebraCaixa.valor)}`)
  }
  for (const a of r.adicionais) partes.push(`${a.descricao} ${formatarMoeda(a.valor)}${a.incideInss === false ? ' (sem INSS)' : ''}`)
  return partes.join(' + ')
}

export function validarRegraSalario(r: Omit<RegraSalario, 'id'>): Record<string, string> {
  const e: Record<string, string> = {}
  if (!r.nome.trim()) e.nome = 'D?? um nome ?? regra.'
  if (r.base === 'fixo' && !(Number(r.valorFixo) > 0)) e.valorFixo = 'Informe o sal??rio fixo.'
  if (r.valeAlimentacaoDia != null && (Number.isNaN(r.valeAlimentacaoDia) || r.valeAlimentacaoDia < 0)) {
    e.valeAlimentacaoDia = 'Valor do V.A. inv??lido.'
  }
  if (r.valeTransporteDia != null && (Number.isNaN(r.valeTransporteDia) || r.valeTransporteDia < 0)) {
    e.valeTransporteDia = 'Valor do vale-transporte inv??lido.'
  }
  if (r.adicionais.some((a) => !a.descricao.trim() || !(a.valor > 0))) e.adicionais = 'Cada adicional precisa de descri????o e valor.'
  if (r.quebraCaixa) {
    const v = r.quebraCaixa.valor
    if (r.quebraCaixa.tipo === 'percentual' && !(v > 0 && v <= 100)) e.quebraCaixa = 'Quebra de caixa: percentual entre 0 e 100.'
    if (r.quebraCaixa.tipo === 'fixo' && !(v > 0)) e.quebraCaixa = 'Quebra de caixa: informe o valor por m??s.'
  }
  return e
}

export function validarRegraComissao(r: Omit<RegraComissao, 'id'>): Record<string, string> {
  const e: Record<string, string> = {}
  if (!r.nome.trim()) e.nome = 'D?? um nome ?? regra de comiss??o.'
  if (r.tipo === 'percentual') {
    if (!(Number(r.percentual) > 0) || Number(r.percentual) > 100) e.percentual = 'Percentual entre 0 e 100.'
  } else {
    if (!r.faixas.length) e.faixas = 'Inclua pelo menos uma faixa.'
    else if (r.faixas.some((f) => !(f.percentual >= 0) || f.percentual > 100)) e.faixas = 'Percentual das faixas entre 0 e 100.'
    else if (r.faixas.slice(0, -1).some((f) => f.ate == null)) e.faixas = 'S?? a ??ltima faixa pode ficar sem limite.'
    else if (r.faixas.some((f, i) => i > 0 && f.ate != null && f.ate <= (r.faixas[i - 1].ate ?? 0))) {
      e.faixas = 'Os limites das faixas precisam ser crescentes.'
    }
  }
  return e
}

// ????????? Contracheque ????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

export type LinhaContracheque = { codigo: string; descricao: string; referencia: string; valor: number }

export type Contracheque = {
  id: string
  competencia: string
  funcionarioId: string
  funcionarioNome: string
  cargo: string
  regraSalarioId: string | null
  proventos: LinhaContracheque[]
  descontos: LinhaContracheque[]
  totalProventos: number
  totalDescontos: number
  liquido: number
  baseInss: number
  /** Base do IRRF depois das dedu????es (ou do desconto simplificado). */
  baseIrrf?: number
  /** FGTS do m??s (depositado pela empresa; n??o sai do sal??rio). */
  baseFgts?: number
  fgts?: number
  baseComissao: number
  status: 'rascunho' | 'fechado'
  avisos: string[]
  geradoEm?: string
  /** Quem fechou e quando (o fechado n??o se altera nem se exclui). */
  fechadoPor?: string | null
  fechadoEm?: string | null
  /** Cada reabertura fica registrada com o motivo. */
  reaberturas?: { motivo: string; por: string; em: string }[]
}

export type EntradaContracheque = {
  competencia: string
  funcionario: {
    id: string
    nome: string
    cargo?: string | null
    dataAdmissao?: string | null
    dataDesligamento?: string | null
    dependentesIrrf?: number | null
    optaValeTransporte?: boolean | null
    /** Custo por dia do trajeto aprovado pelo RH (null = ainda n??o aprovado). */
    valeTransporteDia?: number | null
  }
  /** Regra de sal??rio do cargo: sal??rio, adicionais (inclusive insalubridade/periculosidade), V.A. e comiss??o. */
  regra: RegraSalario | null
  comissao: RegraComissao | null
  config: ConfigFolha
  apuracao: ApuracaoMes | null
  /** Valor vendido no m??s (base da comiss??o). */
  baseComissao: number
  /**
   * Comiss??o j?? calculada pela regra de Vendas (com produtos de % pr??prio e devolu????es).
   * Quando vem, substitui o c??lculo simples de `comissao` sobre `baseComissao`.
   */
  valorComissao?: number
  /**
   * Pr??mios do m??s (Pessoas ??? Sal??rios ??? Premia????es) j?? apurados. Pr??mio por desempenho n??o
   * integra a remunera????o nem ?? base de INSS/FGTS (CLT art. 457 ????2?? e 4??), mas ?? renda: entra no IRRF.
   */
  premios?: { descricao: string; referencia: string; valor: number }[]
  /** Premia????es do cargo que n??o pagaram no m??s, com o motivo (v??o para os avisos). */
  avisosPremios?: string[]
}

function diasNoMes(competencia: string) {
  const [a, m] = competencia.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

/** Dias de contrato dentro da compet??ncia (m??s comercial de 30 dias). */
export function diasDeContratoNoMes(competencia: string, admissao?: string | null, desligamento?: string | null): number {
  const total = diasNoMes(competencia)
  const inicio = admissao && admissao.slice(0, 7) === competencia ? Number(admissao.slice(8, 10)) : 1
  const fim = desligamento && desligamento.slice(0, 7) === competencia ? Number(desligamento.slice(8, 10)) : total
  if (admissao && admissao.slice(0, 7) > competencia) return 0
  if (desligamento && desligamento.slice(0, 7) < competencia) return 0
  const dias = Math.max(0, fim - inicio + 1)
  return dias >= total ? 30 : Math.min(30, dias)
}

/** Dias de VA/VT no m??s: dias ??teis (sem os feriados de folga) ??? faltas + dias trabalhados em folga. */
export function diasDeBeneficio(a: Pick<ApuracaoMes, 'diasUteis' | 'faltas' | 'diasTrabalhoEmFolga'>): number {
  return Math.max(0, (a.diasUteis ?? 0) - (a.faltas ?? 0) + (a.diasTrabalhoEmFolga ?? 0))
}

/** Texto da refer??ncia no contracheque, ex.: "20 dias (21 ??teis ??? 1 falta; 1 feriado no m??s)". */
export function referenciaDiasBeneficio(a: Pick<ApuracaoMes, 'diasUteis' | 'faltas' | 'diasTrabalhoEmFolga' | 'feriadosNoMes'>): string {
  const partes = [`${a.diasUteis} ??teis`]
  if (a.faltas) partes.push(`??? ${a.faltas} falta${a.faltas > 1 ? 's' : ''}`)
  if (a.diasTrabalhoEmFolga) partes.push(`+ ${a.diasTrabalhoEmFolga} em folga`)
  const feriados = a.feriadosNoMes ? `; ${a.feriadosNoMes} feriado${a.feriadosNoMes > 1 ? 's' : ''} no m??s` : ''
  return `${diasDeBeneficio(a)} dias (${partes.join(' ')}${feriados})`
}

export function calcularContracheque(e: EntradaContracheque): Omit<Contracheque, 'id' | 'status' | 'geradoEm'> {
  const avisos: string[] = []
  const proventos: LinhaContracheque[] = []
  const descontos: LinhaContracheque[] = []
  const { config, regra, apuracao } = e

  // O sal??rio vem s?? da regra de sal??rio do cargo (Pessoas ??? Sal??rios).
  const salarioContratual = salarioDaRegra(regra, config)
  if (!regra) avisos.push('Nenhuma regra de sal??rio para o cargo: cadastre em Pessoas ??? Sal??rios (sal??rio zero neste contracheque).')
  else if (!salarioContratual) avisos.push('A regra de sal??rio do cargo est?? sem valor: confira em Pessoas ??? Sal??rios.')
  if (salarioContratual > 0 && salarioContratual < config.salarioMinimo) {
    avisos.push(`Sal??rio abaixo do m??nimo nacional (${formatarMoeda(config.salarioMinimo)}) ??? CF art. 7??, IV. Confira (jornada parcial paga proporcional).`)
  }
  if (!apuracao) avisos.push('Funcion??rio sem jornada: faltas, extras, noturno e V.A. n??o foram calculados.')
  if (apuracao?.compensacao === 'banco_horas' && apuracao.bancoHoras) {
    const h = Math.abs(apuracao.bancoHoras) / 60
    avisos.push(
      `Banco de horas: ${apuracao.bancoHoras > 0 ? 'cr??dito' : 'd??bito'} de ${h.toFixed(2).replace('.', ',')} h no m??s, ` +
        'n??o pago nem descontado (compensar com folgas em at?? 6 meses, art. 59 ??5?? da CLT).'
    )
  }

  const dias = diasDeContratoNoMes(e.competencia, e.funcionario.dataAdmissao, e.funcionario.dataDesligamento)
  const salarioMes = arredondar((salarioContratual / 30) * dias)
  proventos.push({ codigo: '001', descricao: 'Sal??rio base', referencia: `${dias} dias`, valor: salarioMes })

  // Insalubridade e periculosidade n??o se acumulam (art. 193 ??2??): vale a maior.
  const grau = GRAUS_INSALUBRIDADE.find((g) => g.valor === (regra?.insalubridade ?? 'nao')) ?? GRAUS_INSALUBRIDADE[0]
  const valorInsalubridade = (config.salarioMinimo * grau.percentual) / 100
  const valorPericulosidade = regra?.periculosidade ? salarioContratual * 0.3 : 0
  let adicionalRisco = 0
  if (valorPericulosidade > 0 && valorPericulosidade >= valorInsalubridade) {
    adicionalRisco = valorPericulosidade
    proventos.push({ codigo: '050', descricao: 'Adicional de periculosidade 30%', referencia: `${dias} dias`, valor: arredondar((valorPericulosidade / 30) * dias) })
  } else if (valorInsalubridade > 0) {
    adicionalRisco = valorInsalubridade
    proventos.push({ codigo: '051', descricao: `Adicional de insalubridade ${grau.percentual}%`, referencia: `${dias} dias`, valor: arredondar((valorInsalubridade / 30) * dias) })
  }
  if (valorPericulosidade > 0 && valorInsalubridade > 0) {
    avisos.push('A regra de sal??rio tem insalubridade e periculosidade: pago s?? o maior (art. 193 ??2?? da CLT).')
  }

  // Os adicionais de risco integram a hora para extras e noturno (S??mula 132 e OJ 47 do TST).
  const valorHora = (salarioContratual + adicionalRisco) / (config.divisorHora || 220)
  let variaveis = 0

  if (apuracao && apuracao.extras > 0) {
    const horas = apuracao.extras / 60
    const valor = arredondar(horas * valorHora * (1 + config.adicionalHoraExtra / 100))
    variaveis += valor
    proventos.push({ codigo: '010', descricao: `Horas extras ${config.adicionalHoraExtra}%`, referencia: `${horas.toFixed(2).replace('.', ',')} h`, valor })
  }
  if (apuracao && apuracao.extras100 > 0) {
    const horas = apuracao.extras100 / 60
    const valor = arredondar(horas * valorHora * (1 + config.adicionalHoraExtra100 / 100))
    variaveis += valor
    proventos.push({ codigo: '011', descricao: `Horas extras ${config.adicionalHoraExtra100}% (folga)`, referencia: `${horas.toFixed(2).replace('.', ',')} h`, valor })
  }
  if (apuracao && apuracao.noturno > 0) {
    // Hora noturna reduzida: 52min30s de rel??gio valem 1 hora (art. 73 ??1??).
    const horas = apuracao.noturno / 52.5
    const valor = arredondar(horas * valorHora * (config.adicionalNoturno / 100))
    variaveis += valor
    proventos.push({ codigo: '015', descricao: `Adicional noturno ${config.adicionalNoturno}%`, referencia: `${horas.toFixed(2).replace('.', ',')} h`, valor })
  }

  const comissao = e.valorComissao ?? calcularComissao(e.comissao, e.baseComissao)
  if (e.comissao) {
    variaveis += comissao
    proventos.push({
      codigo: '020',
      descricao: `Comiss??o (${e.comissao.nome})`,
      referencia: formatarMoeda(e.baseComissao),
      valor: comissao,
    })
  }

  // DSR sobre as vari??veis: valor ?? dias ??teis ?? domingos do m??s.
  const domingos = domingosDaCompetencia(e.competencia)
  const diasUteis = diasNoMes(e.competencia) - domingos
  if (variaveis > 0 && diasUteis > 0) {
    proventos.push({
      codigo: '016',
      descricao: 'DSR sobre extras, noturno e comiss??o',
      referencia: `${domingos} dom. / ${diasUteis} ??teis`,
      valor: arredondar((variaveis / diasUteis) * domingos),
    })
  }

  // Quebra de caixa: natureza salarial (S??mula 247 do TST) ??? entra na base do INSS e do FGTS.
  const quebraMensal = valorQuebraCaixa(regra?.quebraCaixa, salarioContratual)
  if (quebraMensal > 0 && regra?.quebraCaixa) {
    proventos.push({
      codigo: '025',
      descricao: 'Quebra de caixa',
      referencia: regra.quebraCaixa.tipo === 'percentual' ? `${regra.quebraCaixa.valor.toLocaleString('pt-BR')}% ?? ${dias} dias` : `${dias} dias`,
      valor: arredondar((quebraMensal / 30) * dias),
    })
  }

  // Adicionais fixos que entram na base do INSS (os que n??o entram v??o depois do c??lculo, como o V.A.).
  for (const [i, a] of (regra?.adicionais ?? []).entries()) {
    if (a.incideInss === false) continue
    proventos.push({ codigo: `03${i}`, descricao: a.descricao, referencia: '', valor: arredondar((a.valor / 30) * dias) })
  }

  if (apuracao && apuracao.faltas > 0) {
    descontos.push({
      codigo: '101',
      descricao: 'Faltas',
      referencia: `${apuracao.faltas} dia${apuracao.faltas > 1 ? 's' : ''}`,
      valor: arredondar((salarioContratual / 30) * apuracao.faltas),
    })
  }
  if (apuracao && apuracao.semanasComFalta > 0) {
    descontos.push({
      codigo: '103',
      descricao: 'DSR perdido (falta sem justificativa na semana)',
      referencia: `${apuracao.semanasComFalta} semana${apuracao.semanasComFalta > 1 ? 's' : ''}`,
      valor: arredondar((salarioContratual / 30) * apuracao.semanasComFalta),
    })
  }
  if (apuracao && apuracao.debito > 0) {
    const horas = apuracao.debito / 60
    descontos.push({
      codigo: '102',
      descricao: 'Atrasos e sa??das antecipadas',
      referencia: `${horas.toFixed(2).replace('.', ',')} h`,
      valor: arredondar(horas * valorHora),
    })
  }

  const somaProventosSalariais = proventos.reduce((s, p) => s + p.valor, 0)
  const somaDescontosSalariais = descontos.reduce((s, d) => s + d.valor, 0)
  const baseInss = arredondar(Math.max(0, somaProventosSalariais - somaDescontosSalariais))
  const inss = calcularInss(baseInss, config.tabelaInss)
  if (inss > 0) descontos.push({ codigo: '110', descricao: 'INSS', referencia: formatarMoeda(baseInss), valor: inss })

  // Pr??mios: fora da base do INSS/FGTS, dentro do rendimento do IRRF.
  const premios = (e.premios ?? []).filter((p) => p.valor > 0)
  for (const [i, p] of premios.entries()) {
    proventos.push({ codigo: `06${i}`, descricao: p.descricao, referencia: p.referencia, valor: arredondar(p.valor) })
  }
  const totalPremios = arredondar(premios.reduce((s, p) => s + p.valor, 0))
  avisos.push(...(e.avisosPremios ?? []))

  const dependentes = Math.max(0, Math.floor(Number(e.funcionario.dependentesIrrf) || 0))
  const irrf = calcularIrrf(baseInss + totalPremios, inss, dependentes, config)
  if (irrf.valor > 0) {
    descontos.push({
      codigo: '111',
      descricao: 'IRRF',
      referencia: `${formatarMoeda(irrf.base)}${irrf.simplificado ? ' (simplificado)' : dependentes ? ` (${dependentes} dep.)` : ''}`,
      valor: irrf.valor,
    })
  }

  // VA e VT pelo calend??rio: dias ??teis do m??s (escala menos feriados de folga) ??? faltas + dias trabalhados em folga.
  const diasBeneficio = apuracao ? diasDeBeneficio(apuracao) : 0
  const refDias = apuracao ? referenciaDiasBeneficio(apuracao) : ''

  // Vale-transporte: custo do trajeto aprovado de cada funcion??rio (n??o ?? mais da regra do cargo).
  // A empresa paga o que passar de 6% do sal??rio base.
  const vtDia = e.funcionario.valeTransporteDia
  if (e.funcionario.optaValeTransporte && (vtDia == null || vtDia <= 0)) {
    avisos.push('Vale-transporte sem trajeto aprovado (Pessoas ??? Vale-transporte): n??o descontado neste m??s.')
  }
  if (e.funcionario.optaValeTransporte && vtDia && vtDia > 0 && apuracao) {
    const custo = diasBeneficio * vtDia
    const desconto = arredondar(Math.min(custo, (salarioMes * config.percentualValeTransporte) / 100))
    if (desconto > 0) {
      descontos.push({ codigo: '120', descricao: `Vale-transporte (at?? ${config.percentualValeTransporte}%)`, referencia: refDias, valor: desconto })
    }
  }

  for (const [i, a] of (regra?.adicionais ?? []).entries()) {
    if (a.incideInss !== false) continue
    proventos.push({ codigo: `03${i}`, descricao: a.descricao, referencia: 'n??o incide INSS', valor: arredondar((a.valor / 30) * dias) })
  }

  // V.A. n??o integra a base do INSS (benef??cio), entra depois do c??lculo.
  if (regra?.valeAlimentacaoDia && apuracao && diasBeneficio > 0) {
    proventos.push({
      codigo: '040',
      descricao: 'Vale-alimenta????o',
      referencia: `${refDias} ?? ${formatarMoeda(regra.valeAlimentacaoDia)}`,
      valor: arredondar(diasBeneficio * regra.valeAlimentacaoDia),
    })
  }

  const totalProventos = arredondar(proventos.reduce((s, p) => s + p.valor, 0))
  const totalDescontos = arredondar(descontos.reduce((s, d) => s + d.valor, 0))
  return {
    competencia: e.competencia,
    funcionarioId: e.funcionario.id,
    funcionarioNome: e.funcionario.nome,
    cargo: e.funcionario.cargo ?? '',
    regraSalarioId: regra?.id ?? null,
    proventos,
    descontos,
    totalProventos,
    totalDescontos,
    liquido: arredondar(totalProventos - totalDescontos),
    baseInss,
    baseIrrf: irrf.base,
    baseFgts: baseInss,
    fgts: arredondar((baseInss * config.aliquotaFgts) / 100),
    baseComissao: e.baseComissao,
    avisos,
  }
}

export function validarConfigFolha(c: ConfigFolha): string {
  if (!(c.salarioMinimo > 0)) return 'Informe o sal??rio m??nimo.'
  if (!c.tabelaInss.length) return 'Inclua as faixas do INSS.'
  if (c.tabelaInss.some((f) => !(f.aliquota >= 0) || f.aliquota > 100)) return 'Al??quotas do INSS entre 0 e 100.'
  if (c.tabelaInss.some((f, i) => i > 0 && (f.ate ?? Infinity) <= (c.tabelaInss[i - 1].ate ?? 0))) {
    return 'Os limites das faixas do INSS precisam ser crescentes.'
  }
  if (!(c.adicionalHoraExtra >= 50)) return 'A hora extra tem adicional m??nimo de 50% (CF art. 7??, XVI).'
  if (!(c.adicionalHoraExtra100 >= 100)) return 'A hora extra em dia de descanso tem adicional m??nimo de 100%.'
  if (!(c.adicionalNoturno >= 20)) return 'O adicional noturno ?? de no m??nimo 20% (art. 73 da CLT).'
  if (!c.tabelaIrrf.length) return 'Inclua as faixas do IRRF.'
  if (c.tabelaIrrf.some((f) => !(f.aliquota >= 0) || f.aliquota > 100 || !(f.deducao >= 0))) return 'Faixas do IRRF: al??quota entre 0 e 100 e dedu????o n??o negativa.'
  if (c.tabelaIrrf.slice(0, -1).some((f) => f.ate == null)) return 'No IRRF, s?? a ??ltima faixa fica sem limite.'
  if (c.tabelaIrrf.some((f, i) => i > 0 && (f.ate ?? Infinity) <= (c.tabelaIrrf[i - 1].ate ?? 0))) {
    return 'Os limites das faixas do IRRF precisam ser crescentes.'
  }
  if (!(c.deducaoDependenteIrrf >= 0) || !(c.descontoSimplificadoIrrf >= 0)) return 'Dedu????es do IRRF inv??lidas.'
  if (!(c.aliquotaFgts > 0)) return 'Informe a al??quota do FGTS.'
  if (!(c.percentualValeTransporte >= 0) || c.percentualValeTransporte > 6) return 'O desconto do vale-transporte vai de 0 a 6% (Lei 7.418/1985).'
  return ''
}
