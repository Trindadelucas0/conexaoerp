/**
 * Comiss??o de vendas (Pessoas ??? Sal??rios ??? aba "Comiss??o de vendas").
 *
 * V??rias regras, cada uma para todos ou alguns vendedores (a do vendedor ganha da de todos).
 * Se o cargo do vendedor tem regra de sal??rio (Pessoas ??? Sal??rios), vale a comiss??o escolhida
 * l?? ??? inclusive "Sem comiss??o" (ver regraEfetiva).
 * Na regra, o percentual (ou as faixas progressivas) vale para todos os produtos; alguns
 * produtos podem ter um percentual pr??prio, maior ou menor, que substitui o da regra.
 * Faixas progressivas: cada parte do total vendido no per??odo paga o percentual da sua faixa
 * (como o IR).
 *
 * Produto sem "Gera comiss??o" no cadastro NUNCA gera comiss??o, nem com percentual pr??prio.
 * A base ?? o valor dos itens (sem frete), dos pedidos pagos ou de todos os fechados, menos
 * as devolu????es.
 */

export type FaixaComissaoVenda = { ate: number | null; percentual: number }

export type RegraComissaoVenda = {
  tipo: 'percentual' | 'faixas'
  percentual: number
  faixas: FaixaComissaoVenda[]
}

/** Produto com comiss??o diferente da regra (maior ou menor). */
export type ProdutoComissaoEspecial = { produtoId: string; percentual: number }

export type RegraComissaoNomeada = RegraComissaoVenda & {
  id: string
  nome: string
  /** Vazio = todos os vendedores. */
  vendedorIds: string[]
  /** Produtos que pagam um percentual pr??prio em vez do da regra. */
  produtosEspeciais: ProdutoComissaoEspecial[]
  /** 'pago': a venda conta quando o cliente paga; 'fechado': quando o pedido ?? fechado. */
  momento: MomentoComissao
  /** Aparece para quem confere a comiss??o. */
  observacoes: string
}

export type MomentoComissao = 'pago' | 'fechado'

/** Formato antigo (uma regra geral + exce????es por vendedor): s?? lido para converter. */
type ExcecaoVendedorAntiga = RegraComissaoVenda & { vendedorId: string }

/**
 * A comiss??o ?? sempre paga e as devolu????es do per??odo sempre descontadas (n??o h?? mais op????o).
 * "Quando a venda conta" e observa????es ficam em cada regra.
 */
export type ConfigComissaoVendas = {
  regras: RegraComissaoNomeada[]
  atualizadoEm?: string
  atualizadoPor?: string
}

/** Campos antigos (configura????o ??nica), s?? lidos para converter. */
type ConfigAntiga = { momento?: string; observacoes?: string; regraGeral?: RegraComissaoVenda; excecoes?: ExcecaoVendedorAntiga[] }

export const REGRA_GERAL_PADRAO: RegraComissaoNomeada = {
  id: 'geral',
  nome: 'Regra geral',
  vendedorIds: [],
  produtosEspeciais: [],
  tipo: 'percentual',
  percentual: 2,
  faixas: [],
  momento: 'pago',
  observacoes: '',
}

export const CONFIG_COMISSAO_PADRAO: ConfigComissaoVendas = {
  regras: [REGRA_GERAL_PADRAO],
}

function regraLimpa(r: Partial<RegraComissaoNomeada>, i: number, antiga: ConfigAntiga = {}): RegraComissaoNomeada {
  const momento = r.momento ?? antiga.momento
  return {
    id: String(r.id || `regra-${i + 1}`),
    nome: String(r.nome ?? '').slice(0, 80),
    momento: momento === 'fechado' ? 'fechado' : 'pago',
    observacoes: String(r.observacoes ?? antiga.observacoes ?? '').slice(0, 500),
    vendedorIds: Array.isArray(r.vendedorIds) ? r.vendedorIds.map(String) : [],
    produtosEspeciais: Array.isArray(r.produtosEspeciais)
      ? r.produtosEspeciais.filter((p) => p && p.produtoId).map((p) => ({ produtoId: String(p.produtoId), percentual: Number(p.percentual) || 0 }))
      : [],
    tipo: r.tipo === 'faixas' ? 'faixas' : 'percentual',
    percentual: Number(r.percentual) || 0,
    faixas: Array.isArray(r.faixas) ? r.faixas : [],
  }
}

/** Completa a configura????o salva e converte o formato antigo (regra geral + exce????es). */
export function completarConfigComissao(
  parcial: (Partial<Omit<ConfigComissaoVendas, 'regras'>> & { regras?: Partial<RegraComissaoNomeada>[] } & ConfigAntiga) | null | undefined
): ConfigComissaoVendas {
  const p = parcial ?? {}
  // Configura????o antiga: "quando a venda conta" e observa????es eram gerais ??? v??o para cada regra.
  const antiga: ConfigAntiga = { momento: p.momento, observacoes: p.observacoes }
  let regras: RegraComissaoNomeada[]
  if (Array.isArray(p.regras)) {
    regras = p.regras.map((r, i) => regraLimpa(r, i, antiga))
  } else if (p.regraGeral || p.excecoes) {
    regras = [
      regraLimpa({ ...REGRA_GERAL_PADRAO, ...(p.regraGeral ?? {}), id: 'geral', nome: 'Regra geral', vendedorIds: [], produtosEspeciais: [], momento: undefined, observacoes: undefined }, 0, antiga),
      ...(p.excecoes ?? []).map((e, i) => ({ ...regraLimpa(e, i, antiga), id: `vendedor-${e.vendedorId || i}`, nome: 'Regra do vendedor', vendedorIds: e.vendedorId ? [e.vendedorId] : [] })),
    ]
  } else {
    regras = [regraLimpa(REGRA_GERAL_PADRAO, 0, antiga)]
  }
  return {
    regras,
    ...(p.atualizadoEm ? { atualizadoEm: p.atualizadoEm, atualizadoPor: p.atualizadoPor } : {}),
  }
}

function validarRegra(r: RegraComissaoVenda, onde: string): string {
  if (r.tipo === 'percentual') {
    if (!Number.isFinite(r.percentual) || r.percentual < 0 || r.percentual > 50) return `${onde}: percentual entre 0 e 50%.`
    return ''
  }
  if (!r.faixas.length) return `${onde}: cadastre pelo menos uma faixa.`
  let anterior = 0
  for (const [i, f] of r.faixas.entries()) {
    if (!Number.isFinite(f.percentual) || f.percentual < 0 || f.percentual > 50) return `${onde}, faixa ${i + 1}: percentual entre 0 e 50%.`
    const ultima = i === r.faixas.length - 1
    if (f.ate == null && !ultima) return `${onde}: s?? a ??ltima faixa pode ficar sem limite.`
    if (f.ate != null && f.ate <= anterior) return `${onde}, faixa ${i + 1}: o limite precisa ser maior que o da faixa anterior.`
    if (f.ate != null) anterior = f.ate
  }
  if (r.faixas[r.faixas.length - 1].ate != null) return `${onde}: deixe a ??ltima faixa sem limite ("acima de").`
  return ''
}

/**
 * V??rias regras podem valer para os mesmos vendedores (o cargo escolhe a sua na regra de
 * sal??rio); para quem n??o tem regra de sal??rio vale a primeira da lista (ver regraDoVendedor).
 * Os nomes precisam ser diferentes, porque ?? pelo nome que o cargo escolhe.
 */
export function validarConfigComissao(c: ConfigComissaoVendas): string {
  if (!c.regras.length) return 'Cadastre pelo menos uma regra de comiss??o.'
  const nomes = new Set<string>()
  for (const [i, r] of c.regras.entries()) {
    if (!r.nome.trim()) return `D?? um nome ?? regra ${i + 1}.`
    const nome = r.nome.trim()
    const chaveNome = nome.toLocaleLowerCase('pt-BR')
    if (nomes.has(chaveNome)) return `J?? existe uma regra chamada ???${nome}???. Use outro nome.`
    nomes.add(chaveNome)
    const erro = validarRegra(r, nome)
    if (erro) return erro
    const vistos = new Set<string>()
    for (const p of r.produtosEspeciais) {
      if (vistos.has(p.produtoId)) return `${nome}: o mesmo produto aparece duas vezes na lista de comiss??o diferente.`
      vistos.add(p.produtoId)
      if (!Number.isFinite(p.percentual) || p.percentual < 0 || p.percentual > 50) return `${nome}: percentual de cada produto entre 0 e 50%.`
    }
  }
  return ''
}

/**
 * Regra do vendedor (quando o cargo dele n??o tem regra de sal??rio): a que escolhe o vendedor
 * ganha da de todos os vendedores; havendo mais de uma, vale a primeira da lista.
 */
export function regraDoVendedor(c: Pick<ConfigComissaoVendas, 'regras'>, vendedorId: string): RegraComissaoNomeada | null {
  return c.regras.find((r) => r.vendedorIds.includes(vendedorId)) ?? c.regras.find((r) => !r.vendedorIds.length) ?? null
}

/**
 * Regra que vale para o vendedor. A regra de sal??rio do cargo (Pessoas ??? Sal??rios) manda:
 *   - escolhaDoCargo undefined ??? o cargo n??o tem regra de sal??rio: vale a escolha por vendedor;
 *   - null/'' ??? a regra de sal??rio diz "Sem comiss??o";
 *   - id ??? a regra de comiss??o escolhida no cargo (null se ela foi exclu??da).
 */
export function regraEfetiva(c: Pick<ConfigComissaoVendas, 'regras'>, vendedorId: string, escolhaDoCargo?: string | null): RegraComissaoNomeada | null {
  if (escolhaDoCargo === undefined) return regraDoVendedor(c, vendedorId)
  if (!escolhaDoCargo) return null
  return c.regras.find((r) => r.id === escolhaDoCargo) ?? null
}

/** Percentual pr??prio do produto na regra, ou null (segue o da regra). */
export function percentualEspecial(r: RegraComissaoNomeada, produtoId: string | null | undefined): number | null {
  if (!produtoId) return null
  return r.produtosEspeciais.find((p) => p.produtoId === produtoId)?.percentual ?? null
}

const arred = (v: number) => Math.round(v * 100) / 100

/** Comiss??o sobre um valor pela regra (faixas progressivas). */
export function comissaoPelaRegra(regra: RegraComissaoVenda, base: number): number {
  if (base <= 0) return 0
  if (regra.tipo === 'percentual') return arred((base * regra.percentual) / 100)
  let total = 0
  let inicio = 0
  for (const f of regra.faixas) {
    const fim = f.ate ?? Infinity
    if (base <= inicio) break
    total += ((Math.min(base, fim) - inicio) * f.percentual) / 100
    inicio = fim
  }
  return arred(total)
}

export function descreverRegra(r: RegraComissaoVenda & { produtosEspeciais?: ProdutoComissaoEspecial[] }): string {
  let texto: string
  if (r.tipo === 'percentual') {
    texto = `${r.percentual}% sobre as vendas`
  } else {
    let inicio = 0
    texto = r.faixas
      .map((f) => {
        const t = f.ate == null ? `acima de R$ ${inicio.toLocaleString('pt-BR')}: ${f.percentual}%` : `at?? R$ ${f.ate.toLocaleString('pt-BR')}: ${f.percentual}%`
        if (f.ate != null) inicio = f.ate
        return t
      })
      .join(' ?? ')
  }
  const especiais = r.produtosEspeciais?.length ?? 0
  return especiais ? `${texto} ?? ${especiais} produto${especiais > 1 ? 's' : ''} com % pr??prio` : texto
}

/** Item de venda para o c??lculo. */
export type ItemComissao = { valor: number; geraComissao: boolean; produtoId?: string | null; percentualDesconto?: number }

export type ResultadoComissao = {
  /** Base que segue o percentual/faixas da regra. */
  baseRegra: number
  /** Base dos produtos com percentual pr??prio. */
  baseEspecial: number
  comissao: number
  regra: RegraComissaoNomeada | null
  /** Itens de produtos sem "Gera comiss??o" (nunca pagam). */
  baseSemComissao: number
}

/**
 * Comiss??o do vendedor no per??odo. Produto sem "Gera comiss??o" fica de fora sempre; produto com
 * percentual pr??prio paga o dele; o resto entra na base da regra (percentual ou faixas).
 * As devolu????es saem das bases na propor????o do que foi vendido.
 */
export function calcularComissaoVendedor(
  c: ConfigComissaoVendas,
  vendedorId: string,
  itens: ItemComissao[],
  devolucoes: number,
  escolhaDoCargo?: string | null
): ResultadoComissao {
  const regra = regraEfetiva(c, vendedorId, escolhaDoCargo)
  let baseRegra = 0
  let baseSemComissao = 0
  const especiais = new Map<number, number>()
  for (const i of itens) {
    if (!i.geraComissao || !regra) {
      baseSemComissao += i.valor
      continue
    }
    const proprio = percentualEspecial(regra, i.produtoId)
    if (proprio == null) baseRegra += i.valor
    else especiais.set(proprio, (especiais.get(proprio) ?? 0) + i.valor)
  }
  const baseEspecial = [...especiais.values()].reduce((s, v) => s + v, 0)
  const total = baseRegra + baseEspecial
  // Devolu????es do per??odo sempre descontadas.
  const fator = total ? Math.max(0, total - devolucoes) / total : 1
  const comissaoRegra = regra ? comissaoPelaRegra(regra, baseRegra * fator) : 0
  const comissaoEspecial = [...especiais.entries()].reduce((s, [pct, base]) => s + (base * fator * pct) / 100, 0)
  return {
    baseRegra: arred(baseRegra * fator),
    baseEspecial: arred(baseEspecial * fator),
    comissao: arred(comissaoRegra + comissaoEspecial),
    regra,
    baseSemComissao: arred(baseSemComissao),
  }
}
