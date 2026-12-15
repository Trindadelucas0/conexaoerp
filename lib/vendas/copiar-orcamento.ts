/**
 * Copiar or??amento de outro vendedor: o vendedor que vai fechar a venda faz uma c??pia
 * dele (o original continua com o outro vendedor). A c??pia nasce em aberto, com data de
 * hoje, validade padr??o e hist??rico pr??prio; libera????o de desconto, agendamento de
 * entrega, link do cliente e pedido gerado n??o passam para a c??pia.
 */
import { CRM_VAZIO, type CrmOrcamento } from './crm'

type Dados = Record<string, unknown>

/** Campos que s??o do or??amento original e n??o da negocia????o. */
const CAMPOS_DO_ORIGINAL = [
  'id',
  'numero',
  'data',
  'validade',
  'status',
  'vendedorId',
  'criadoPor',
  'pedidoVenda',
  'historico',
  'createdAt',
  'updatedAt',
  'crm',
  'tokenCliente',
  'descontoLiberado',
  'dataEntrega',
  'periodoEntrega',
  'copiadoDe',
  'motivoCancelamento',
  'creditoUsado',
] as const

export type ResumoOrcamentoOutroVendedor = {
  id: string
  numero: string
  data: string
  validade: string | null
  status: string
  clienteNome: string
  cnpj: string | null
  vendedorNome: string
  total: number
}

export function montarCopiaOrcamento(
  origem: Dados,
  opcoes: { hoje: string; validade: string; usuarioId: string; quem: string; vendedorOrigemNome: string; novoId: () => string }
): Dados {
  const copia: Dados = { ...origem }
  for (const campo of CAMPOS_DO_ORIGINAL) delete copia[campo]
  const itens = Array.isArray(origem.itens) ? (origem.itens as Dados[]) : []
  copia.itens = itens.map((item) => ({ ...item, id: opcoes.novoId() }))
  copia.status = 'em_aberto'
  copia.data = opcoes.hoje
  copia.validade = opcoes.validade
  copia.vendedorId = opcoes.usuarioId
  copia.criadoPor = opcoes.usuarioId
  copia.copiadoDe = { id: origem.id, numero: origem.numero ?? null, vendedorId: origem.vendedorId ?? null, vendedorNome: opcoes.vendedorOrigemNome }
  const crm: CrmOrcamento = {
    ...CRM_VAZIO,
    interacoes: [
      {
        em: new Date().toISOString(),
        por: opcoes.quem,
        texto: `Copiado do or??amento n?? ${origem.numero ?? '?'} (vendedor: ${opcoes.vendedorOrigemNome}).`,
        tipo: 'etapa',
      },
    ],
  }
  copia.crm = crm
  return copia
}

/** Busca por n??, nome do cliente ou CPF/CNPJ (s?? os d??gitos, com 3 ou mais). */
export function orcamentoCombinaBusca(o: Record<string, unknown>, termo: string): boolean {
  const t = termo.trim().toLowerCase()
  if (!t) return true
  const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const palavras = semAcento(t).split(/\s+/)
  const textos = [String(o.numero ?? ''), semAcento(String(o.clienteNome ?? '')), String(o.cnpj ?? '').toLowerCase()]
  if (palavras.every((p) => textos.some((x) => x.includes(p)))) return true
  const digitos = t.replace(/\D/g, '')
  return digitos.length >= 3 && String(o.cnpj ?? '').replace(/\D/g, '').includes(digitos)
}
