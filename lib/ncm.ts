/**
 * Cadastro de NCM (Configura????es ??? Fiscal ??? NCM): cada NCM usado nos produtos ?? cadastrado
 * aqui com a sua parametriza????o fiscal, que a nota fiscal usa no c??lculo:
 *
 *  - Situa????o do ICMS (CST):
 *      00 tributada integralmente ?? 20 com redu????o de base ?? 40 isenta ?? 41 n??o tributada ??
 *      60 ICMS j?? cobrado por substitui????o tribut??ria (sem destaque na venda)
 *  - Redu????o da base do ICMS (%), usada no CST 20.
 *  - Al??quota interna pr??pria (%), quando o NCM tem al??quota diferente da padr??o da empresa
 *    (vale s?? nas opera????es dentro do estado). Em branco = a padr??o.
 *  - PIS/COFINS: tributado (CST 01), monof??sico (04), al??quota zero (06) ou isento (07).
 *  - CEST (7 d??gitos), obrigat??rio na NF-e para produtos com ST.
 *  - Al??quota de IPI (%), informativa (com??rcio n??o destaca IPI na revenda).
 *
 * O produto s?? aceita NCM cadastrado e ativo.
 */

export const CSTS_ICMS = [
  { valor: '00', rotulo: '00 ??? Tributada integralmente' },
  { valor: '20', rotulo: '20 ??? Com redu????o de base de c??lculo' },
  { valor: '40', rotulo: '40 ??? Isenta' },
  { valor: '41', rotulo: '41 ??? N??o tributada' },
  { valor: '60', rotulo: '60 ??? ICMS cobrado anteriormente por ST' },
] as const

export type CstIcms = (typeof CSTS_ICMS)[number]['valor']

export const REGIMES_PIS_COFINS = [
  { valor: 'tributado', cst: '01', rotulo: 'Tributado (CST 01)' },
  { valor: 'monofasico', cst: '04', rotulo: 'Monof??sico ??? revenda a al??quota zero (CST 04)' },
  { valor: 'aliquota_zero', cst: '06', rotulo: 'Al??quota zero (CST 06)' },
  { valor: 'isento', cst: '07', rotulo: 'Isento (CST 07)' },
] as const

export type RegimePisCofins = (typeof REGIMES_PIS_COFINS)[number]['valor']

export type ParametrosFiscaisNcm = {
  cstIcms: CstIcms
  /** % de redu????o da base do ICMS (s?? no CST 20). */
  reducaoBaseIcms: number
  /** Al??quota interna pr??pria do NCM (%); null = a padr??o da empresa. */
  aliquotaIcmsInterna: number | null
  regimePisCofins: RegimePisCofins
  cest: string
  aliquotaIpi: number
}

export type Ncm = ParametrosFiscaisNcm & {
  id: string
  /** 8 d??gitos, sem pontos. */
  codigo: string
  descricao: string
  ativo: boolean
  createdAt?: string
  updatedAt?: string
}

export const PARAMETROS_NCM_PADRAO: ParametrosFiscaisNcm = {
  cstIcms: '00',
  reducaoBaseIcms: 0,
  aliquotaIcmsInterna: null,
  regimePisCofins: 'tributado',
  cest: '',
  aliquotaIpi: 0,
}

export const somenteDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '')

/** 8 d??gitos ??? 0000.00.00 */
export function formatarNcm(codigo: string): string {
  const d = somenteDigitos(codigo)
  return d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d
}

export function rotuloCstIcms(cst: string | null | undefined): string {
  return CSTS_ICMS.find((c) => c.valor === cst)?.rotulo ?? '???'
}

export function regimePisCofins(valor: string | null | undefined) {
  return REGIMES_PIS_COFINS.find((r) => r.valor === valor) ?? REGIMES_PIS_COFINS[0]
}

/** Resumo curto da parametriza????o, para a lista. */
export function resumoParametros(n: ParametrosFiscaisNcm): string {
  const partes = [`ICMS CST ${n.cstIcms}`]
  if (n.cstIcms === '20') partes.push(`redu????o ${n.reducaoBaseIcms.toLocaleString('pt-BR')}%`)
  if (n.aliquotaIcmsInterna != null) partes.push(`al??q. interna ${n.aliquotaIcmsInterna.toLocaleString('pt-BR')}%`)
  partes.push(`PIS/COFINS ${regimePisCofins(n.regimePisCofins).cst}`)
  if (n.aliquotaIpi) partes.push(`IPI ${n.aliquotaIpi.toLocaleString('pt-BR')}%`)
  return partes.join(' ?? ')
}

const percentual = (v: unknown) => {
  if (v === '' || v == null) return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

/**
 * Confere e normaliza os par??metros fiscais (parciais, para a edi????o em massa).
 * Devolve os valores prontos para gravar ou o primeiro erro em texto.
 */
export function validarParametros(
  dados: Record<string, unknown>,
  parcial = false
): { valores: Partial<ParametrosFiscaisNcm>; erro: string } {
  const valores: Partial<ParametrosFiscaisNcm> = {}
  const tem = (campo: string) => campo in dados && dados[campo] !== undefined
  if (tem('cstIcms') || !parcial) {
    const cst = String(dados.cstIcms ?? PARAMETROS_NCM_PADRAO.cstIcms)
    if (!CSTS_ICMS.some((c) => c.valor === cst)) return { valores, erro: 'Situa????o do ICMS (CST) inv??lida.' }
    valores.cstIcms = cst as CstIcms
  }
  if (tem('reducaoBaseIcms') || !parcial) {
    const r = percentual(dados.reducaoBaseIcms) ?? 0
    if (Number.isNaN(r) || r < 0 || r >= 100) return { valores, erro: 'Redu????o da base do ICMS deve ser de 0 a 99,99%.' }
    valores.reducaoBaseIcms = r
  }
  if (tem('aliquotaIcmsInterna') || !parcial) {
    const a = percentual(dados.aliquotaIcmsInterna)
    if (a != null && (Number.isNaN(a) || a < 0 || a > 40)) return { valores, erro: 'Al??quota interna de ICMS deve ser de 0 a 40% (ou em branco para usar a padr??o).' }
    valores.aliquotaIcmsInterna = a
  }
  if (tem('regimePisCofins') || !parcial) {
    const reg = String(dados.regimePisCofins ?? PARAMETROS_NCM_PADRAO.regimePisCofins)
    if (!REGIMES_PIS_COFINS.some((r) => r.valor === reg)) return { valores, erro: 'Regime de PIS/COFINS inv??lido.' }
    valores.regimePisCofins = reg as RegimePisCofins
  }
  if (tem('cest') || !parcial) {
    const cest = somenteDigitos(dados.cest)
    if (cest && cest.length !== 7) return { valores, erro: 'CEST deve ter 7 d??gitos (ou ficar em branco).' }
    valores.cest = cest
  }
  if (tem('aliquotaIpi') || !parcial) {
    const ipi = percentual(dados.aliquotaIpi) ?? 0
    if (Number.isNaN(ipi) || ipi < 0 || ipi > 100) return { valores, erro: 'Al??quota de IPI deve ser de 0 a 100%.' }
    valores.aliquotaIpi = ipi
  }
  // Coer??ncia: com o CST final (o novo ou o atual), redu????o s?? faz sentido no CST 20.
  if (!parcial && valores.cstIcms === '20' && !valores.reducaoBaseIcms) {
    return { valores, erro: 'No CST 20, informe o percentual de redu????o da base.' }
  }
  if (!parcial && valores.cstIcms !== '20') valores.reducaoBaseIcms = 0
  return { valores, erro: '' }
}

/** Confere o NCM inteiro (cadastro/edi????o). */
export function validarNcm(dados: Record<string, unknown>): { valores: Omit<Ncm, 'id'>; erro: string } {
  const codigo = somenteDigitos(dados.codigo)
  const descricao = String(dados.descricao ?? '').trim()
  const vazio = { ...PARAMETROS_NCM_PADRAO, codigo, descricao, ativo: dados.ativo !== false }
  if (codigo.length !== 8) return { valores: vazio, erro: 'NCM deve ter 8 d??gitos.' }
  if (!descricao) return { valores: vazio, erro: 'Informe a descri????o do NCM.' }
  const { valores, erro } = validarParametros(dados)
  if (erro) return { valores: vazio, erro }
  return { valores: { ...vazio, ...(valores as ParametrosFiscaisNcm) }, erro: '' }
}

/**
 * Aplica a edi????o em massa a um NCM, mantendo a coer??ncia (CST diferente de 20 zera a redu????o;
 * CST 20 sem redu????o ?? recusado). Devolve o NCM novo ou o erro.
 */
export function aplicarEdicaoEmMassa(ncm: Ncm, alteracoes: Partial<ParametrosFiscaisNcm> & { ativo?: boolean }): { ncm: Ncm; erro: string } {
  const novo: Ncm = { ...ncm, ...alteracoes }
  if (novo.cstIcms !== '20') novo.reducaoBaseIcms = 0
  if (novo.cstIcms === '20' && !novo.reducaoBaseIcms) {
    return { ncm, erro: `NCM ${formatarNcm(ncm.codigo)}: no CST 20, informe o percentual de redu????o da base.` }
  }
  return { ncm: novo, erro: '' }
}
