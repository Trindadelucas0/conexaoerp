/**
 * Fun????es da log??stica (Configura????es ??? Log??stica ??? Fun????es da log??stica).
 *
 * Cada fun????o cadastrada diz quais atividades a pessoa faz e em que ordem de prioridade.
 * O cargo marca uma ou mais fun????es (Pessoas ??? Cargos) e a convoca????o ativa entrega o trabalho
 * seguindo essa ordem: o que vem primeiro na lista ?? oferecido antes.
 */

export const ATIVIDADES_LOGISTICA = [
  { valor: 'separacao', rotulo: 'Separa????o de pedidos', ajuda: 'Miss??es de separa????o convocadas no coletor.' },
  { valor: 'contagem_entrada', rotulo: 'Contagem de entrada', ajuda: 'Contar ??s cegas a mercadoria das notas de compra. O cargo tamb??m precisa da tela Contagens de entrada.' },
  { valor: 'armazenagem', rotulo: 'Guarda de mercadoria', ajuda: 'Levar a mercadoria recebida ou devolvida para o endere??o.' },
  { valor: 'reposicao', rotulo: 'Reposi????o de picking', ajuda: 'Abastecer o endere??o de separa????o.' },
  { valor: 'inventario', rotulo: 'Invent??rio (contagem de endere??o)', ajuda: 'Contar o saldo de um endere??o.' },
  { valor: 'movimentacao', rotulo: 'Movimenta????o entre endere??os', ajuda: 'Mudar a mercadoria de endere??o.' },
  { valor: 'entrega', rotulo: 'Entrega (motorista/ajudante)', ajuda: 'Sair com os pedidos para entregar. N??o entra na ordem do coletor.' },
] as const

export type AtividadeLogistica = (typeof ATIVIDADES_LOGISTICA)[number]['valor']

const VALORES = ATIVIDADES_LOGISTICA.map((a) => a.valor) as readonly string[]

/** Atividades feitas no coletor (tela Minha miss??o). A entrega fica fora. */
export const ATIVIDADES_DO_COLETOR: readonly AtividadeLogistica[] = ['separacao', 'contagem_entrada', 'armazenagem', 'reposicao', 'inventario', 'movimentacao']

/** Tarefas do dep??sito: s??o requisi????es (o tipo da requisi????o ?? o pr??prio valor). */
export const ATIVIDADES_DO_DEPOSITO: readonly AtividadeLogistica[] = ['armazenagem', 'reposicao', 'inventario', 'movimentacao']

/**
 * Telas do cargo que d??o acesso ?? Minha miss??o (o coletor): quem separa, conta entrada ou faz
 * tarefa do dep??sito recebe o trabalho por ela.
 */
export const TELAS_DO_COLETOR: readonly string[] = ['separacao', 'requisicoes', 'guardar-mercadorias', 'contagens']

export function rotuloAtividade(valor: string): string {
  return ATIVIDADES_LOGISTICA.find((a) => a.valor === valor)?.rotulo ?? valor
}

export type FuncaoLogisticaCadastro = {
  id: string
  nome: string
  descricao: string | null
  ativo: boolean
  /** Fun????o que j?? vem com o sistema: pode ser alterada, n??o exclu??da. */
  fixa: boolean
  /** Atividades em ordem de prioridade (a primeira ?? a mais priorit??ria). */
  atividades: AtividadeLogistica[]
}

/** O que vale enquanto ningu??m mexeu: igual ao comportamento de antes do cadastro existir. */
export const FUNCOES_LOGISTICA_PADRAO: readonly FuncaoLogisticaCadastro[] = [
  {
    id: 'separacao',
    nome: 'Separa????o de pedidos',
    descricao: 'Equipe do dep??sito: separa pedidos e, sem separa????o, conta entradas e faz as tarefas do dep??sito.',
    ativo: true,
    fixa: true,
    atividades: ['separacao', 'contagem_entrada', 'armazenagem', 'reposicao', 'inventario', 'movimentacao'],
  },
  { id: 'entrega', nome: 'Entrega (motorista/ajudante)', descricao: 'Sai com os pedidos para entregar.', ativo: true, fixa: true, atividades: ['entrega'] },
]

export type EntradaFuncaoLogistica = { nome?: unknown; descricao?: unknown; ativo?: unknown; atividades?: unknown }

/** Confere e limpa o que veio da tela. */
export function validarFuncaoLogistica(entrada: EntradaFuncaoLogistica): { erro: string } | { dados: Omit<FuncaoLogisticaCadastro, 'id' | 'fixa'> } {
  const nome = String(entrada.nome ?? '').trim()
  if (nome.length < 3) return { erro: 'Informe o nome da fun????o (pelo menos 3 letras).' }
  if (nome.length > 60) return { erro: 'O nome da fun????o pode ter at?? 60 letras.' }
  const lista = Array.isArray(entrada.atividades) ? entrada.atividades.map(String) : []
  const desconhecida = lista.find((a) => !VALORES.includes(a))
  if (desconhecida) return { erro: `Atividade desconhecida: ${desconhecida}.` }
  const atividades = [...new Set(lista)] as AtividadeLogistica[]
  if (!atividades.length) return { erro: 'Marque pelo menos uma atividade para a fun????o.' }
  const descricao = String(entrada.descricao ?? '').trim().slice(0, 200)
  return { dados: { nome, descricao: descricao || null, ativo: entrada.ativo !== false, atividades } }
}

/**
 * Ordem de prioridade de quem tem v??rias fun????es: vale a melhor posi????o de cada atividade
 * entre as fun????es; no empate, a fun????o que vem antes no cadastro.
 */
export function juntarAtividades(funcoes: readonly Pick<FuncaoLogisticaCadastro, 'ativo' | 'atividades'>[]): AtividadeLogistica[] {
  const melhor = new Map<AtividadeLogistica, [number, number]>()
  funcoes.forEach((f, ordemFuncao) => {
    if (!f.ativo) return
    f.atividades.forEach((a, posicao) => {
      const atual = melhor.get(a)
      if (!atual || posicao < atual[0]) melhor.set(a, [posicao, ordemFuncao])
    })
  })
  return [...melhor.entries()].sort((x, y) => x[1][0] - y[1][0] || x[1][1] - y[1][1]).map(([a]) => a)
}
