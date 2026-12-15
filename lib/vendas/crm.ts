/**
 * Or??amentos como CRM do vendedor: etapas da negocia????o, contatos registrados,
 * pr??ximo contato e motivo de perda dos or??amentos que n??o fecharam.
 */

export const ETAPAS_CRM = [
  { valor: 'novo', rotulo: 'Novo' },
  { valor: 'contato', rotulo: 'Em contato' },
  { valor: 'negociacao', rotulo: 'Em negocia????o' },
] as const
export type EtapaCrm = (typeof ETAPAS_CRM)[number]['valor']

export const MOTIVOS_PERDA = [
  { valor: 'preco', rotulo: 'Pre??o acima do esperado' },
  { valor: 'concorrente', rotulo: 'Fechou com o concorrente' },
  { valor: 'prazo_entrega', rotulo: 'Prazo de entrega' },
  { valor: 'sem_estoque', rotulo: 'Falta de estoque' },
  { valor: 'condicao_pagamento', rotulo: 'Condi????o de pagamento' },
  { valor: 'desistiu', rotulo: 'Cliente desistiu da compra' },
  { valor: 'sem_retorno', rotulo: 'Cliente n??o respondeu' },
  { valor: 'credito', rotulo: 'Cr??dito n??o aprovado' },
  { valor: 'outro', rotulo: 'Outro motivo' },
] as const
export type MotivoPerda = (typeof MOTIVOS_PERDA)[number]['valor']

export type InteracaoCrm = { em: string; por: string; texto: string; tipo: 'contato' | 'etapa' | 'perda' | 'reabertura' }

export type CrmOrcamento = {
  etapa: EtapaCrm
  proximoContato: string | null
  interacoes: InteracaoCrm[]
  perda: { motivo: MotivoPerda; detalhe: string; em: string; por: string } | null
}

export const CRM_VAZIO: CrmOrcamento = { etapa: 'novo', proximoContato: null, interacoes: [], perda: null }

/** Situa????o do or??amento na vis??o do vendedor. */
export type SituacaoCrm = 'negociacao' | 'vencido' | 'ganho' | 'perdido'

export const ROTULO_SITUACAO_CRM: Record<SituacaoCrm, string> = {
  negociacao: 'Em aberto',
  vencido: 'Vencido ??? justificar',
  ganho: 'Fechado (virou pedido)',
  perdido: 'Perdido',
}

type OrcamentoCrm = { status: string; validade?: string | null; crm?: Partial<CrmOrcamento> | null }

export function situacaoCrm(o: OrcamentoCrm, hoje: string): SituacaoCrm {
  if (o.status === 'convertido') return 'ganho'
  if (o.status === 'perdido') return 'perdido'
  if (o.status === 'expirado' || (o.validade && o.validade.slice(0, 10) < hoje)) return 'vencido'
  return 'negociacao'
}

export function crmDo(o: OrcamentoCrm): CrmOrcamento {
  return { ...CRM_VAZIO, ...(o.crm ?? {}), interacoes: o.crm?.interacoes ?? [] }
}

export function rotuloMotivo(m: string): string {
  return MOTIVOS_PERDA.find((x) => x.valor === m)?.rotulo ?? m
}

/** Data do pr??ximo contato de um or??amento ainda aberto (em negocia????o ou vencido sem justificar); '' se n??o h??. */
export function proximoContatoAgendado(o: OrcamentoCrm, hoje: string): string {
  const situacao = situacaoCrm(o, hoje)
  if (situacao !== 'negociacao' && situacao !== 'vencido') return ''
  return crmDo(o).proximoContato ?? ''
}

/** Contato atrasado: a data do pr??ximo contato j?? passou e o or??amento segue aberto. */
export function contatoAtrasado(o: OrcamentoCrm, hoje: string): boolean {
  const crm = crmDo(o)
  return situacaoCrm(o, hoje) === 'negociacao' && !!crm.proximoContato && crm.proximoContato < hoje
}
