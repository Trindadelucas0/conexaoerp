/**
 * Documento do or??amento para o cliente: o que sai na impress??o e na p??gina do link
 * enviado pelo WhatsApp. S?? dados que o cliente pode ver (nada de observa????o interna).
 */
export type DocumentoOrcamento = {
  numero: string
  data: string
  validade: string
  empresa: {
    nome: string
    cnpj: string
    telefone: string
    email: string
    endereco: string
  }
  cliente: {
    nome: string
    documento: string
    telefone: string
    email: string
    contato: string
  }
  vendedor: string
  condicaoPagamento: string
  tipoEntrega: string
  /** "10/12/2026 ??? Manh??" quando a entrega est?? agendada; '' se n??o. */
  entregaAgendada: string
  enderecoEntrega: string
  itens: Array<{
    codigo: string
    descricao: string
    marca: string
    quantidade: number
    unidade: string
    precoUnitario: number
    percentualDesconto: number
    total: number
  }>
  subtotal: number
  descontoTotal: number
  frete: number
  outrasDespesas: number
  totalSt: number
  total: number
  mensagem: string
}

/** N??mero para o WhatsApp do cliente; `marcado` = o cadastro diz que tem WhatsApp. */
export type TelefoneEnvio = {
  /** S?? d??gitos com DDI 55, pronto para o wa.me. */
  numero: string
  exibicao: string
  origem: string
  marcado: boolean
}

export function textoEnvioOrcamento(numero: string, link: string): string {
  return `Ol??! Segue o or??amento n?? ${numero}. Para ver e baixar em PDF, acesse: ${link}`
}

/** Link s?? funciona fora deste computador se o sistema estiver publicado na internet. */
export function linkSoFuncionaNestaMaquina(origem: string): boolean {
  try {
    const host = new URL(origem).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost')
  } catch {
    return false
  }
}
