/**
 * Autoriza????o no servidor (API local): a tela esconde, mas quem decide ?? aqui.
 *
 *  - Administrador pode tudo.
 *  - Gravar (POST/PUT/PATCH/DELETE) exige a permiss??o "modulo:acao" do recurso
 *    (as mesmas que as telas verificam) ou, nas telas de Pessoas que n??o t??m
 *    permiss??o pr??pria, acesso ?? tela.
 *  - Ler dados sens??veis (sal??rios, folha, acessos) exige acesso ?? tela.
 *  - Mudar acesso ao sistema (cargo/acessos de algu??m, acesso de um cargo) ?? s??
 *    do Administrador ??? evita que algu??m aumente o pr??prio acesso.
 */

import { TELAS_DO_COLETOR } from '@/lib/funcoes-logistica'
import { chaveLiberacao, rotuloLiberacao, telaDoCatalogo, type TelaCatalogo } from '@/lib/liberacoes'

export type PerfilAutorizacao = {
  ehAdmin: boolean
  paginas: string[]
  permissoes: string[]
  /** Detalhe por tela: itens bloqueados ("tela/item"). Ver lib/liberacoes. */
  bloqueios?: string[]
}

type RegraRecurso = {
  /** M??dulo de permiss??o para gravar (ex.: "clientes" ??? clientes:create/edit/delete). */
  modulo?: string
  /** Sem m??dulo: basta ter acesso a uma destas telas para gravar. */
  telasGravar?: string[]
  /** Leitura protegida: precisa de acesso a uma destas telas. */
  telasLer?: string[]
}

const PESSOAS_LEITURA = ['funcionarios', 'cargos', 'jornadas', 'controle-ponto', 'contratacao', 'salarios', 'contra-cheques', 'desempenho', 'ferias']

const TELAS_NOTAS = ['emissao-nf', 'nota-manual', 'apuracao-impostos']
const TELAS_REQUISICOES = ['separacao', 'requisicoes', 'guardar-mercadorias']
const TELAS_LOGISTICA = ['entregas', 'totem-retirada']

const REGRAS: Record<string, RegraRecurso> = {
  companies: { modulo: 'cadastros' },
  clientes: { modulo: 'clientes' },
  fornecedores: { modulo: 'fornecedores' },
  transportadoras: { modulo: 'transportadoras' },
  'tipos-veiculo': { modulo: 'configuracoes' },
  'funcoes-logistica': { modulo: 'configuracoes' },
  'regras-convocacao': { modulo: 'configuracoes' },
  produtos: { modulo: 'produtos' },
  orcamentos: { modulo: 'vendas' },
  'pedidos-venda': { modulo: 'vendas' },
  'devolucoes-venda': { modulo: 'vendas' },
  // Consultas: tudo de um cliente / de um fornecedor (vendas, compras e financeiro juntos) ??? s?? quem tem a tela.
  'vida-cliente': { telasGravar: ['vida-cliente'], telasLer: ['vida-cliente'] },
  'vida-fornecedor': { telasGravar: ['vida-fornecedor'], telasLer: ['vida-fornecedor'] },
  'notas-fiscais': { telasGravar: TELAS_NOTAS, telasLer: TELAS_NOTAS },
  'pedidos-compra': { modulo: 'compras' },
  'sugestao-compras': { telasGravar: ['sugestao-compras'], telasLer: ['sugestao-compras'] },
  // Relat??rios: dados de vendas, financeiro e compras juntos ??? s?? quem tem a tela.
  relatorios: { telasGravar: ['dashboard'], telasLer: ['dashboard'] },
  // Ler (limite e acompanhamento) ?? livre para quem est?? logado; gravar ?? de configura????es.
  'configuracoes-compras': { modulo: 'configuracoes' },
  estoque: { modulo: 'estoque' },
  'enderecos-wms': { modulo: 'estoque' },
  'estrutura-wms': { modulo: 'estoque' },
  // Saldo por endere??o: ajustar/inventariar ?? da tela pr??pria; ler serve a quem cuida do estoque.
  'estoque-enderecos': {
    telasGravar: ['saldos-endereco'],
    telasLer: ['saldos-endereco', 'estoque', 'indicadores-separacao'],
  },
  // Entrada de notas de compra: an??lise e baixa (compras), contagem ??s cegas (log??stica) e auditoria.
  'entrada-notas': { telasLer: ['entrada-notas', 'auditoria-entradas'] },
  contagens: { telasGravar: ['contagens'], telasLer: ['contagens'] },
  // Quem separa precisa s?? da tela; o servidor ainda exige ser o respons??vel pela ordem.
  requisicoes: { telasGravar: TELAS_REQUISICOES, telasLer: TELAS_REQUISICOES },
  // Miss??es: o operador v?? s?? as dele; a equipe ?? de quem tem a tela Indicadores da separa????o.
  'missoes-separacao': {
    telasGravar: [...TELAS_DO_COLETOR, 'indicadores-separacao'],
    telasLer: [...TELAS_DO_COLETOR, 'indicadores-separacao', 'desempenho'],
  },
  logistica: { telasGravar: TELAS_LOGISTICA, telasLer: TELAS_LOGISTICA },
  // Auditoria: o registro de tudo que foi alterado (com o antes e o depois) ??? s?? quem tem a tela.
  auditoria: { telasGravar: ['auditoria'], telasLer: ['auditoria'] },
  // Cr??dito do cliente: consulta de quem monta o or??amento ou recebe no caixa.
  'credito-cliente': { telasGravar: ['orcamentos', 'receber-pagamento'], telasLer: ['orcamentos', 'receber-pagamento'] },
  contas: { modulo: 'financeiro' },
  'contas-a-pagar': { modulo: 'financeiro' },
  'contas-a-receber': { modulo: 'financeiro' },
  // Concilia????o: extrato do banco e movimentos da empresa ??? s?? quem tem a tela (gravar pede financeiro).
  'conciliacao-bancaria': { modulo: 'financeiro', telasLer: ['conciliacao-bancaria', 'extratos-bancarios'] },
  'planos-financeiros': { modulo: 'financeiro' },
  cfops: { modulo: 'financeiro' },
  'recorrencias-financeiras': { modulo: 'financeiro' },
  // Configura????o do recebimento: ler ?? livre (o caixa escolhe o cart??o); gravar ?? do financeiro.
  adquirentes: { modulo: 'financeiro' },
  'cartoes-pagamento': { modulo: 'financeiro' },
  'parametros-boleto': { modulo: 'financeiro' },
  configuracoes: { modulo: 'configuracoes' },
  // Condi????es de pagamento: ler ?? livre (o or??amento escolhe); gravar ?? de configura????es.
  'condicoes-pagamento': { modulo: 'configuracoes' },
  'focus-nfe': { modulo: 'configuracoes' },
  // Ler ?? livre (o cadastro de produto escolhe o NCM); gravar ?? de configura????es.
  ncms: { modulo: 'configuracoes' },
  // Pessoas
  funcionarios: { modulo: 'funcionarios', telasLer: PESSOAS_LEITURA },
  cargos: { telasGravar: ['cargos'] },
  jornadas: { telasGravar: ['jornadas'] },
  ponto: { telasGravar: ['controle-ponto'], telasLer: ['controle-ponto'] },
  'registros-ponto': { telasGravar: ['controle-ponto'], telasLer: ['controle-ponto', 'desempenho', 'contra-cheques', 'ferias'] },
  admissoes: { telasGravar: ['contratacao'], telasLer: ['contratacao'] },
  // F??rias l?? a regra para estimar o valor (o sal??rio s?? existe na regra de sal??rio do cargo).
  'regras-salario': { telasGravar: ['salarios'], telasLer: ['salarios', 'contra-cheques', 'cargos', 'ferias'] },
  'regras-comissao': { telasGravar: ['salarios'], telasLer: ['salarios', 'contra-cheques'] },
  // Premia????es: ficam na tela Pessoas ??? Sal??rios (aba Premia????es).
  'regras-premiacao': { telasGravar: ['salarios'], telasLer: ['salarios', 'contra-cheques'] },
  // Vale-transporte: linhas/tarifas e aprova????o dos trajetos ficam na tela Pessoas ??? Vale-transporte.
  'vale-transporte': { telasGravar: ['vale-transporte'], telasLer: ['vale-transporte'] },
  'linhas-transporte': { telasGravar: ['vale-transporte'], telasLer: ['vale-transporte', 'funcionarios', 'contratacao'] },
  // Regras de comiss??o de vendas: ficam na tela Pessoas ??? Sal??rios.
  'comissao-vendas': { telasGravar: ['salarios'], telasLer: ['salarios'] },
  'configuracoes-rh': { telasGravar: ['salarios'], telasLer: ['salarios', 'contra-cheques', 'ferias'] },
  contracheques: { telasGravar: ['contra-cheques'], telasLer: ['contra-cheques'] },
  ferias: { telasGravar: ['ferias'], telasLer: ['ferias'] },
  // Calend??rio de feriados: grava quem tem a tela; o ponto, o contracheque e as f??rias leem.
  feriados: { telasGravar: ['feriados'], telasLer: ['feriados', 'controle-ponto', 'contra-cheques', 'ferias', 'desempenho'] },
  'desempenho-lancamentos': { telasGravar: ['desempenho'], telasLer: ['desempenho'] },
}

/** Rotas que qualquer pessoa logada usa (perfil, tema, consultas de apoio). */
const LIVRES = new Set(['auth', 'pendencias', 'paginas', 'frete', 'ia', 'users', 'meu-ponto'])

function acaoDoMetodo(metodo: string, segmentos: string[]): string {
  const acao = segmentos[2] ?? (segmentos[1] && !/^[0-9a-f-]{8,}$|^[a-z]+-\d+$/i.test(segmentos[1]) ? segmentos[1] : '')
  // Liberar a retirada vencida ?? decis??o de supervisor (mesma permiss??o de aprovar).
  if (acao === 'aprovacao' || acao === 'aprovar' || acao === 'liberar-retirada') return 'approve'
  if (metodo === 'DELETE') return 'delete'
  if (metodo === 'POST' && !segmentos[1]) return 'create'
  if (segmentos[0] === 'orcamentos' && (acao === 'finalizar' || acao === 'copiar')) return 'create'
  return 'edit'
}

const TELA_DO_RELATORIO: Record<string, string> = {
  dashboard: 'dashboard',
  dre: 'relatorio-dre',
  comissao: 'relatorio-comissao',
  vendas: 'relatorio-vendas',
  estoque: 'relatorio-estoque',
}

const temTela = (p: PerfilAutorizacao, telas: string[]) => telas.some((t) => p.paginas.includes(t))

/** Tela aberta com "Alterar" desligado no cargo: s?? consulta. Devolve o motivo, ou ''. */
function soConsulta(perfil: PerfilAutorizacao, tela: string): string {
  const chave = chaveLiberacao(tela, 'edit')
  return (perfil.bloqueios ?? []).includes(chave) ? `Seu acesso a esta tela ?? s?? para consulta (${rotuloLiberacao(chave)}).` : ''
}

/** Motivo da recusa, ou '' se pode. */
export function autorizarRota(perfil: PerfilAutorizacao, metodo: string, segmentos: string[]): string {
  if (perfil.ehAdmin) return ''
  const recurso = segmentos[0] ?? ''
  if (!recurso || LIVRES.has(recurso)) return ''
  // Cada relat??rio tem a sua tela (Relat??rios ??? Dashboard, DRE, Comiss??o, Estoque).
  if (recurso === 'relatorios') {
    const chave = TELA_DO_RELATORIO[segmentos[1] ?? '']
    return chave && temTela(perfil, [chave]) ? '' : 'Voc?? n??o tem acesso a este relat??rio.'
  }
  // Consulta de pessoa por CPF/CNPJ (cadastro compartilhado) ?? leitura de apoio.
  if (segmentos[1] === 'por-documento' && metodo === 'GET') return ''
  // Notas de compra recebidas: a lista e o XML servem ?? Entrada de Notas e ?? Auditoria de entradas.
  if (recurso === 'focus-nfe' && ['nfe-recebidas', 'recursos-documento', 'jobs'].includes(segmentos[1] ?? '')) {
    if (metodo === 'GET') return temTela(perfil, ['entrada-notas', 'auditoria-entradas']) ? '' : 'Voc?? n??o tem acesso a estes dados.'
    if (!temTela(perfil, ['entrada-notas'])) return 'Sem acesso ?? tela Entrada de Notas.'
    return soConsulta(perfil, 'entrada-notas')
  }
  // Marcar a nota como auditada ?? da tela Auditoria de entradas; o resto ?? da Entrada de Notas.
  if (recurso === 'entrada-notas' && metodo !== 'GET') {
    const tela = segmentos[2] === 'auditar' || segmentos[2] === 'precificacao' ? 'auditoria-entradas' : 'entrada-notas'
    if (!temTela(perfil, [tela])) return 'Voc?? n??o tem acesso a esta tela.'
    return soConsulta(perfil, tela)
  }
  const bloqueios = perfil.bloqueios ?? []
  // A????o especial bloqueada no detalhe da tela (fechar pedido, dar baixa, cancelar nota???).
  const detalheBloqueado = metodo === 'GET' ? '' : detalheDaRota(metodo, segmentos)
  if (detalheBloqueado && bloqueios.includes(detalheBloqueado)) {
    return `Seu acesso n??o permite esta a????o (${rotuloLiberacao(detalheBloqueado)}).`
  }
  // Gerar o link do or??amento para o cliente n??o altera o or??amento: vale como leitura.
  if (recurso === 'orcamentos' && segmentos[2] === 'link-cliente' && metodo === 'POST') {
    return autorizarRota(perfil, 'GET', segmentos)
  }
  // A????es com permiss??o pr??pria.
  if (metodo !== 'GET') {
    // Abrir/fechar o turno do caixa ?? libera????o pr??pria do cargo (come??a desligada).
    if (recurso === 'turnos-caixa' && (segmentos[1] === 'abrir' || segmentos[2] === 'fechar')) {
      return podeOperarTurno(perfil) ? '' : 'Seu cargo n??o tem libera????o para abrir ou fechar o turno do caixa.'
    }
    if (recurso === 'receber-pagamento' || recurso === 'turnos-caixa') {
      return perfil.permissoes.includes('vendas:create') ? '' : 'Sem permiss??o para esta a????o (vendas:create).'
    }
    // Gerar o pedido a partir da sugest??o ?? criar pedido de compra.
    if (recurso === 'sugestao-compras' && segmentos[1] === 'pedido') {
      if (!temTela(perfil, ['sugestao-compras'])) return 'Sem acesso ?? tela Sugest??o de compras.'
      return perfil.permissoes.includes('compras:create') ? '' : 'Sem permiss??o para criar pedido de compra (compras:create).'
    }
    // Confer??ncia e baixa da devolu????o s??o da log??stica (tela Confirmar devolu????o).
    if (recurso === 'devolucoes-venda' && ['bipar', 'qualidade', 'receber'].includes(segmentos[2] ?? '')) {
      return temTela(perfil, ['confirmar-devolucao']) ? '' : 'Sem acesso ?? tela Confirmar devolu????o.'
    }
    if (recurso === 'pedidos-venda' && segmentos[2] === 'saida-estoque') {
      return perfil.permissoes.includes('estoque:edit') || perfil.permissoes.includes('vendas:edit') || temTela(perfil, ['entregas'])
        ? ''
        : 'Sem permiss??o para registrar a sa??da do estoque (estoque:edit ou tela Entregas e retiradas).'
    }
  }
  // Recurso sem regra: segue livre para quem est?? logado.
  const regra = REGRAS[recurso]
  if (!regra) return ''

  if (metodo === 'GET') {
    if (regra.telasLer && !temTela(perfil, regra.telasLer)) return 'Voc?? n??o tem acesso a estes dados.'
    return ''
  }

  if (regra.modulo) {
    const acao = acaoDoMetodo(metodo, segmentos)
    const chave = `${regra.modulo}:${acao}`
    if (!perfil.permissoes.includes(chave)) return `Sem permiss??o para esta a????o (${chave}).`
    // A permiss??o ?? do m??dulo; o detalhe por tela pode ter tirado esta a????o desta tela.
    const telas = (TELAS_DO_RECURSO[recurso] ?? [])
      .filter((t) => perfil.paginas.includes(t))
      .map((t) => telaDoCatalogo(t))
      .filter((t): t is TelaCatalogo => !!t && (t.acoes as readonly string[]).includes(acao))
    if (telas.length && telas.every((t) => bloqueios.includes(chaveLiberacao(t.chave, acao)))) {
      return `Seu acesso n??o permite esta a????o (${rotuloLiberacao(chaveLiberacao(telas[0].chave, acao))}).`
    }
    return ''
  }
  if (regra.telasGravar) {
    const abertas = regra.telasGravar.filter((t) => perfil.paginas.includes(t))
    if (!abertas.length) return 'Voc?? n??o tem acesso a esta tela.'
    // Telas sem m??dulo: "Alterar" desligado em todas as telas que dariam a grava????o = s?? consulta.
    const soConsulta = abertas.every((t) => {
      const tela = telaDoCatalogo(t)
      return !!tela && tela.acoes.includes('edit') && bloqueios.includes(chaveLiberacao(t, 'edit'))
    })
    if (soConsulta) return `Seu acesso a esta tela ?? s?? para consulta (${rotuloLiberacao(chaveLiberacao(abertas[0], 'edit'))}).`
  }
  return ''
}

/** Tela(s) onde cada recurso com m??dulo ?? gravado (para o detalhe por tela). */
const TELAS_DO_RECURSO: Record<string, string[]> = {
  companies: ['cadastros'],
  clientes: ['clientes', 'clientes-aprovacao'],
  fornecedores: ['fornecedores'],
  transportadoras: ['transportadoras'],
  produtos: ['produtos'],
  funcionarios: ['funcionarios'],
  orcamentos: ['orcamentos'],
  'pedidos-venda': ['pedidos-venda'],
  'devolucoes-venda': ['devolucoes-venda'],
  'pedidos-compra': ['pedidos-compra'],
  estoque: ['estoque'],
  'enderecos-wms': ['enderecos-wms'],
  'estrutura-wms': ['enderecos-wms'],
  contas: ['contas'],
  'contas-a-pagar': ['contas-a-pagar'],
  'contas-a-receber': ['contas-a-receber'],
  configuracoes: ['configuracoes'],
  'condicoes-pagamento': ['configuracoes'],
  'focus-nfe': ['configuracoes'],
  ncms: ['configuracoes'],
  'tipos-veiculo': ['configuracoes'],
  'funcoes-logistica': ['configuracoes'],
  'regras-convocacao': ['configuracoes'],
  'configuracoes-compras': ['configuracoes'],
}

/** Chave da libera????o ("tela/item") que cobre uma a????o especial, ou ''. */
/** Pode abrir e fechar o turno do caixa: tela Receber pagamento, "Receber" e a libera????o do turno. */
export function podeOperarTurno(perfil: PerfilAutorizacao): boolean {
  if (perfil.ehAdmin) return true
  return (
    perfil.paginas.includes('receber-pagamento') &&
    perfil.permissoes.includes('vendas:create') &&
    !(perfil.bloqueios ?? []).includes('receber-pagamento/turno')
  )
}

export function detalheDaRota(metodo: string, segmentos: string[]): string {
  const [recurso, id, acao, extra] = segmentos
  if (metodo !== 'POST') return ''
  if (recurso === 'orcamentos' && id && acao === 'finalizar') return 'orcamentos/finalizar'
  if (recurso === 'orcamentos' && id && acao === 'reabrir') return 'orcamentos/reabrir'
  if (recurso === 'orcamentos' && id && acao === 'link-cliente') return 'orcamentos/enviar'
  if (recurso === 'pedidos-venda' && id && acao === 'saida-estoque') return 'pedidos-venda/saida-estoque'
  if (recurso === 'notas-fiscais' && id && acao === 'cancelar') return 'emissao-nf/cancelar'
  if (recurso === 'sugestao-compras' && id === 'pedido') return 'sugestao-compras/gerar-pedido'
  if ((recurso === 'contas-a-pagar' || recurso === 'contas-a-receber') && id === 'baixas') {
    return `${recurso}/${extra === 'cancelar' ? 'estornar' : 'baixar'}`
  }
  return ''
}

// ????????? A????es irrevers??veis ???????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

/**
 * A????es que pedem a senha de quem faz (cabe??alho X-Confirmacao-Senha), at?? para o Administrador:
 * cancelar nota fiscal, registrar devolu????o, dar baixa na devolu????o (log??stica), estornar baixa
 * e excluir conta a pagar/receber.
 * Devolve a descri????o da a????o, ou '' quando n??o precisa.
 */
export function exigeConfirmacaoSenha(metodo: string, segmentos: string[]): string {
  const [recurso, id, acao, extra] = segmentos
  if (metodo === 'POST' && recurso === 'notas-fiscais' && id && acao === 'cancelar' && !extra) return 'cancelar a nota fiscal'
  if (metodo === 'POST' && recurso === 'devolucoes-venda' && !id) return 'registrar a devolu????o'
  if (metodo === 'POST' && recurso === 'devolucoes-venda' && id && acao === 'receber' && !extra) return 'dar baixa na devolu????o'
  if (
    metodo === 'POST' &&
    (recurso === 'contas-a-pagar' || recurso === 'contas-a-receber') &&
    id === 'baixas' &&
    !!acao &&
    extra === 'cancelar'
  ) {
    return 'cancelar a baixa'
  }
  if (metodo === 'DELETE' && (recurso === 'contas-a-pagar' || recurso === 'contas-a-receber') && id && !acao) return 'excluir a conta'
  return ''
}

// ????????? Escalada de acesso ??????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

type AcessoPessoaComparavel = { habilitado?: boolean; paginasExtras?: string[]; permissoesExtras?: string[]; detalhado?: boolean } | null | undefined
type AcessoCargoComparavel = { administrador?: boolean; paginas?: string[]; permissoes?: string[]; bloqueios?: string[] } | null | undefined

const mesmaLista = (a: string[] = [], b: string[] = []) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

/**
 * S?? o Administrador muda acesso ao sistema. Para quem n??o ?? admin, recusa quando
 * o corpo altera o cargo, o acesso ou a senha de algu??m (ou o acesso de um cargo).
 */
export function alteraAcesso(
  recurso: string,
  corpo: Record<string, unknown>,
  existente: Record<string, unknown> | undefined
): boolean {
  if (recurso === 'funcionarios') {
    if (typeof corpo.senhaNova === 'string' && corpo.senhaNova) return true
    const novo = corpo.acesso as AcessoPessoaComparavel
    const atual = existente?.acesso as AcessoPessoaComparavel
    if (!existente) return !!novo?.habilitado
    if ('cargoId' in corpo && (corpo.cargoId ?? null) !== (existente.cargoId ?? null)) return true
    if (novo) {
      if (!!novo.habilitado !== !!atual?.habilitado) return true
      // Sem "detalhado", as telas extras voltam a valer inteiras: ?? aumento de acesso.
      // (Sem o campo no corpo conta como desligado: o acesso ?? gravado inteiro.)
      if (!!novo.detalhado !== !!atual?.detalhado) return true
      if (!mesmaLista(novo.paginasExtras, atual?.paginasExtras)) return true
      if (!mesmaLista(novo.permissoesExtras, atual?.permissoesExtras)) return true
    }
    return false
  }
  if (recurso === 'cargos') {
    // Limite de desconto tamb??m ?? acesso: quem n??o ?? admin n??o aumenta o pr??prio limite.
    if ('descontoMaximo' in corpo) {
      const novoLimite = corpo.descontoMaximo ?? null
      if (existente ? novoLimite !== (existente.descontoMaximo ?? null) : novoLimite !== null) return true
    }
    const novo = corpo.acesso as AcessoCargoComparavel
    if (!novo) return false
    const atual = existente?.acesso as AcessoCargoComparavel
    if (!existente) return !!(novo.administrador || novo.paginas?.length || novo.permissoes?.length)
    return (
      !!novo.administrador !== !!atual?.administrador ||
      !mesmaLista(novo.paginas, atual?.paginas) ||
      !mesmaLista(novo.permissoes, atual?.permissoes) ||
      // Tirar um bloqueio tamb??m ?? aumentar acesso (corpo sem a lista = nenhum bloqueio).
      !mesmaLista(novo.bloqueios, atual?.bloqueios)
    )
  }
  return false
}
