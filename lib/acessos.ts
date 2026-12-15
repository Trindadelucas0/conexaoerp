/**
 * Acesso ao sistema: o CARGO define telas e permiss??es; cada pessoa pode ter
 * acessos EXTRAS individuais. Login pelo CPF. O funcion??rio ?? o usu??rio.
 * Pessoas que n??o s??o funcion??rias (contador, s??cio, suporte) s??o "externas".
 */

import { acessoComExtras, rotuloLiberacao } from '@/lib/liberacoes'

export type AcessoCargo = {
  /** Acesso total ao sistema (todas as telas e permiss??es). */
  administrador: boolean
  /** Chaves das telas (ver lib/perfil-design-cliente: paginasPermitidas). */
  paginas: string[]
  /** Permiss??es no formato "modulo:acao", ex.: "clientes:edit". */
  permissoes: string[]
  /**
   * Detalhe por tela (lib/liberacoes): o que est?? BLOQUEADO, ex.: "pedidos-venda/edit",
   * "produtos/campo:preco-venda". Ausente = nada bloqueado (cargos antigos).
   */
  bloqueios?: string[]
}

export const ACESSO_CARGO_VAZIO: AcessoCargo = { administrador: false, paginas: [], permissoes: [] }

export type AcessoPessoa = {
  /** Pode entrar no sistema (login pelo CPF). */
  habilitado: boolean
  paginasExtras: string[]
  permissoesExtras: string[]
  /** Login antigo (e-mail ou "admin"), aceito s?? enquanto a pessoa n??o tem CPF. */
  loginLegado?: string | null
  /** Gravado pela tela nova: nas telas extras s?? vale o item cuja chave est?? em permissoesExtras. */
  detalhado?: boolean
  /** Indica se j?? existe senha (o hash nunca vem para a tela). */
  temSenha?: boolean
}

export const ACESSO_PESSOA_VAZIO: AcessoPessoa = { habilitado: false, paginasExtras: [], permissoesExtras: [] }

// ????????? Cat??logo de permiss??es (o que as telas verificam com usePermissao) ??????????????????

export const ACOES_PERMISSAO = [
  { acao: 'view', rotulo: 'Ver' },
  { acao: 'create', rotulo: 'Criar' },
  { acao: 'edit', rotulo: 'Editar' },
  { acao: 'delete', rotulo: 'Excluir' },
  { acao: 'approve', rotulo: 'Aprovar' },
] as const

export type AcaoPermissao = (typeof ACOES_PERMISSAO)[number]['acao']

export const MODULOS_PERMISSAO: readonly { modulo: string; rotulo: string; acoes: readonly AcaoPermissao[] }[] = [
  { modulo: 'cadastros', rotulo: 'Empresas', acoes: ['view', 'create', 'edit', 'delete'] },
  { modulo: 'clientes', rotulo: 'Clientes', acoes: ['view', 'create', 'edit', 'delete', 'approve'] },
  { modulo: 'fornecedores', rotulo: 'Fornecedores', acoes: ['view', 'create', 'edit', 'delete'] },
  { modulo: 'transportadoras', rotulo: 'Transportadoras', acoes: ['view', 'create', 'edit', 'delete'] },
  { modulo: 'funcionarios', rotulo: 'Funcion??rios', acoes: ['view', 'create', 'edit'] },
  { modulo: 'produtos', rotulo: 'Produtos', acoes: ['view', 'create', 'edit', 'delete'] },
  { modulo: 'vendas', rotulo: 'Vendas (or??amentos e pedidos)', acoes: ['view', 'create', 'edit', 'delete', 'approve'] },
  { modulo: 'compras', rotulo: 'Compras', acoes: ['view', 'create', 'edit', 'delete'] },
  { modulo: 'estoque', rotulo: 'Estoque e WMS', acoes: ['view', 'create', 'edit'] },
  { modulo: 'financeiro', rotulo: 'Financeiro', acoes: ['view', 'create', 'edit', 'delete'] },
  { modulo: 'configuracoes', rotulo: 'Configura????es', acoes: ['view', 'create', 'edit', 'delete'] },
]

export function chavePermissao(modulo: string, acao: string) {
  return `${modulo}:${acao}`
}

export function rotuloPermissao(chave: string): string {
  if (chave.includes('/')) return rotuloLiberacao(chave)
  const [modulo, acao] = chave.split(':')
  const m = MODULOS_PERMISSAO.find((x) => x.modulo === modulo)
  const a = ACOES_PERMISSAO.find((x) => x.acao === acao)
  return `${m?.rotulo ?? modulo}: ${a?.rotulo ?? acao}`
}

/** Converte permiss??es antigas ("clientes.ver", "compras.aprovar") para o formato das telas. */
export function converterPermissaoAntiga(chave: string): string[] {
  if (chave.includes(':')) return [chave]
  const [modulo, acao] = chave.split('.')
  if (!modulo || !acao) return []
  const mapa: Record<string, AcaoPermissao[]> = {
    ver: ['view'],
    editar: ['create', 'edit'],
    criar: ['create'],
    excluir: ['delete'],
    aprovar: ['approve'],
  }
  return (mapa[acao] ?? []).map((a) => chavePermissao(modulo, a))
}

// ????????? Acesso efetivo ??????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

const unicos = (lista: string[]) => [...new Set(lista.filter(Boolean))]

export function acessoEfetivo(
  cargo: { acesso?: Partial<AcessoCargo> | null } | null | undefined,
  pessoa: { acesso?: Partial<AcessoPessoa> | null }
): AcessoCargo {
  const doCargo = { ...ACESSO_CARGO_VAZIO, ...(cargo?.acesso ?? {}) }
  const extras = { ...ACESSO_PESSOA_VAZIO, ...(pessoa.acesso ?? {}) }
  const detalhado = acessoComExtras(
    { paginas: doCargo.paginas, permissoes: doCargo.permissoes, bloqueios: doCargo.bloqueios ?? [] },
    extras,
    !!extras.detalhado
  )
  return {
    administrador: !!doCargo.administrador,
    paginas: unicos(detalhado.paginas),
    // As chaves de libera????o ("tela/item") dos extras continuam na lista: n??o atrapalham.
    permissoes: unicos([...doCargo.permissoes, ...extras.permissoesExtras]),
    bloqueios: unicos(detalhado.bloqueios),
  }
}

export type SituacaoAcesso = 'sem_acesso' | 'sem_cpf' | 'sem_senha' | 'desligado' | 'inativo' | 'ativo'

export const ROTULO_SITUACAO_ACESSO: Record<SituacaoAcesso, string> = {
  sem_acesso: 'Sem acesso',
  sem_cpf: 'Falta CPF',
  sem_senha: 'Falta senha',
  desligado: 'Bloqueado (desligado)',
  inativo: 'Bloqueado',
  ativo: 'Entra no sistema',
}

export function situacaoAcesso(
  pessoa: {
    cpf?: string | null
    ativo?: boolean
    dataDesligamento?: string | null
    acesso?: Partial<AcessoPessoa> | null
  },
  hoje: string
): SituacaoAcesso {
  if (!pessoa.acesso?.habilitado) return 'sem_acesso'
  if (pessoa.ativo === false) return 'inativo'
  if (pessoa.dataDesligamento && pessoa.dataDesligamento <= hoje) return 'desligado'
  if (!pessoa.acesso.temSenha) return 'sem_senha'
  if (!String(pessoa.cpf ?? '').replace(/\D/g, '')) return 'sem_cpf'
  return 'ativo'
}

export function validarSenhaNova(senha: string): string {
  if (!senha) return ''
  if (senha.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.'
  return ''
}
