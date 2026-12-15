/**
 * Agendamento da entrega no or??amento (tipo de entrega "Entregar"): data + per??odo.
 * O limite de dias vem de Configura????es ??? Vendas ??? Par??metros de vendas.
 */
import { somarDiasCivil } from './orcamento-layout'
import {
  REGRAS_PAGAMENTO_PADRAO,
  normalizarRegrasPagamento,
  validarRegrasPagamento,
  type RegrasPagamento,
} from './financeiro/regras-pagamento'

export type PeriodoEntrega = 'manha' | 'tarde'

export const OPCOES_PERIODO_ENTREGA: ReadonlyArray<{ value: PeriodoEntrega; label: string }> = [
  { value: 'manha', label: 'Manh??' },
  { value: 'tarde', label: 'Tarde' },
]

export type ParametrosVendas = {
  /** Quantos dias ?? frente (contando de hoje) a entrega pode ser agendada. */
  diasMaximoEntrega: number
  /** Se n??o, o or??amento s?? aceita cliente escolhido do cadastro (sem ???Digitar???). */
  permitirClienteSemCadastro: boolean
  /** Se n??o, n??o se cadastra nem se vende para pessoa f??sica (s?? cliente com CNPJ). */
  permitirVendaPessoaFisica: boolean
  /**
   * Quantidade de dias para validade do or??amento. Fica gravada em parametrizacaoCustos
   * (?? de l?? que o servidor l??); a tela Par??metros de vendas ?? onde se altera.
   */
  validadeOrcamentoDias: number
  /** Pedido ???A retirar???: quantos dias (a partir da data do pedido) o cliente tem para retirar. */
  diasRetirada: number
  /** O que fazer quando o cliente n??o retira no prazo. */
  acaoRetiradaVencida: AcaoRetiradaVencida
  /** Caixa: travas de forma mais cara que a negociada e o custo de cada forma. */
  regrasPagamento: RegrasPagamento
  /**
   * Pedido fechado pelo vendedor e n??o pago: quantas horas ele espera em Receber pagamento
   * antes de voltar sozinho a or??amento (a reserva do estoque ?? solta). 0 = n??o volta sozinho.
   */
  horasEsperaPagamento: number
}

/** Limite do campo: um ano em horas. */
export const HORAS_ESPERA_PAGAMENTO_MAXIMO = 8760

function horasEsperaValida(horas: number): boolean {
  return Number.isInteger(horas) && horas >= 0 && horas <= HORAS_ESPERA_PAGAMENTO_MAXIMO
}

/**
 * Quantas horas faltam para o pedido fechado e n??o pago voltar a or??amento (zero ou negativo =
 * venceu). Conta da hora em que o vendedor fechou o pedido (createdAt); pedido antigo, s?? com a
 * data, conta do fim daquele dia. Devolve null com o prazo desligado (0) ou sem data no pedido.
 */
export function horasDeEsperaRestantes(pedido: Record<string, unknown>, horas: number, agora: Date): number | null {
  if (!horas) return null
  const criado = typeof pedido.createdAt === 'string' ? Date.parse(pedido.createdAt) : NaN
  const data = typeof pedido.data === 'string' && /^\d{4}-\d{2}-\d{2}/.test(pedido.data) ? new Date(`${pedido.data.slice(0, 10)}T23:59:59`).getTime() : NaN
  const inicio = Number.isFinite(criado) ? criado : data
  if (!Number.isFinite(inicio)) return null
  return (inicio + horas * 3_600_000 - agora.getTime()) / 3_600_000
}

/** Pedido fechado e n??o pago cujo prazo de espera venceu. `horas` = 0 nunca vence. */
export function esperaDePagamentoVencida(pedido: Record<string, unknown>, horas: number, agora: Date): boolean {
  const restam = horasDeEsperaRestantes(pedido, horas, agora)
  return restam !== null && restam <= 0
}

export type AcaoRetiradaVencida = 'bloquear_supervisor' | 'devolver_credito'

export const OPCOES_ACAO_RETIRADA_VENCIDA: ReadonlyArray<{ value: AcaoRetiradaVencida; label: string; explicacao: string }> = [
  {
    value: 'bloquear_supervisor',
    label: 'Bloquear entrega e informar supervisor',
    explicacao:
      'A mercadoria n??o sai (balc??o e totem) at?? um supervisor liberar no pedido. O pedido aparece nas Pend??ncias.',
  },
  {
    value: 'devolver_credito',
    label: 'Devolver automaticamente e gerar cr??dito',
    explicacao:
      'O pedido ?? devolvido sozinho: o estoque reservado volta, as parcelas em aberto s??o abatidas e o que o cliente j?? pagou vira cr??dito (conta a pagar do tipo cr??dito), que ele usa nas pr??ximas compras.',
  },
]

export const PARAMETROS_VENDAS_PADRAO: ParametrosVendas = {
  diasMaximoEntrega: 30,
  permitirClienteSemCadastro: true,
  permitirVendaPessoaFisica: true,
  validadeOrcamentoDias: 14,
  diasRetirada: 7,
  acaoRetiradaVencida: 'bloquear_supervisor',
  regrasPagamento: REGRAS_PAGAMENTO_PADRAO,
  horasEsperaPagamento: 0,
}

/** O prazo gravado, em horas. Quem gravou em dias (campo antigo) continua com o mesmo prazo. */
function horasEsperaGravada(obj: Record<string, unknown>): number {
  if (obj.horasEsperaPagamento !== undefined && horasEsperaValida(Number(obj.horasEsperaPagamento))) return Number(obj.horasEsperaPagamento)
  const dias = Number(obj.diasEsperaPagamento)
  return obj.diasEsperaPagamento !== undefined && Number.isInteger(dias) && dias >= 0 && dias <= 365 ? dias * 24 : PARAMETROS_VENDAS_PADRAO.horasEsperaPagamento
}

function acaoValida(valor: unknown): valor is AcaoRetiradaVencida {
  return OPCOES_ACAO_RETIRADA_VENCIDA.some((o) => o.value === valor)
}

export function normalizarParametrosVendas(bruto: unknown): ParametrosVendas {
  const obj = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
  const dias = Number(obj.diasMaximoEntrega)
  return {
    diasMaximoEntrega: Number.isInteger(dias) && dias >= 0 ? dias : PARAMETROS_VENDAS_PADRAO.diasMaximoEntrega,
    permitirClienteSemCadastro:
      typeof obj.permitirClienteSemCadastro === 'boolean'
        ? obj.permitirClienteSemCadastro
        : PARAMETROS_VENDAS_PADRAO.permitirClienteSemCadastro,
    permitirVendaPessoaFisica:
      typeof obj.permitirVendaPessoaFisica === 'boolean'
        ? obj.permitirVendaPessoaFisica
        : PARAMETROS_VENDAS_PADRAO.permitirVendaPessoaFisica,
    validadeOrcamentoDias: validadeValida(Number(obj.validadeOrcamentoDias))
      ? Number(obj.validadeOrcamentoDias)
      : PARAMETROS_VENDAS_PADRAO.validadeOrcamentoDias,
    diasRetirada: diasRetiradaValido(Number(obj.diasRetirada)) ? Number(obj.diasRetirada) : PARAMETROS_VENDAS_PADRAO.diasRetirada,
    acaoRetiradaVencida: acaoValida(obj.acaoRetiradaVencida) ? obj.acaoRetiradaVencida : PARAMETROS_VENDAS_PADRAO.acaoRetiradaVencida,
    regrasPagamento: normalizarRegrasPagamento(obj.regrasPagamento),
    horasEsperaPagamento: horasEsperaGravada(obj),
  }
}

/**
 * Pedido ???A retirar??? com o prazo vencido e a mercadoria ainda na loja (n??o saiu, n??o foi
 * cancelado nem devolvido, e o supervisor n??o liberou). `hoje` em AAAA-MM-DD.
 */
export function retiradaVencida(pedido: Record<string, unknown>, hoje: string): boolean {
  if (pedido.prazoEntrega !== 'a_retirar') return false
  const ate = typeof pedido.retirarAte === 'string' ? pedido.retirarAte : ''
  if (!ate || ate >= hoje) return false
  if (pedido.saidaEstoque || pedido.estoqueBaixado) return false
  if (pedido.status === 'cancelado' || pedido.devolvidoPorPrazo || pedido.retiradaLiberada) return false
  // O cliente j?? veio buscar (pediu a retirada no totem/balc??o): n??o est?? mais "sem retirar".
  if (pedido.retiradaSolicitadaEm) return false
  return true
}

function diasRetiradaValido(dias: number): boolean {
  return Number.isInteger(dias) && dias >= 0 && dias <= 365
}

/** Pedido ???A retirar???: data limite para o cliente retirar (AAAA-MM-DD), ou null nos outros tipos. */
export function prazoRetirada(prazoEntrega: unknown, dataPedido: string, diasRetirada: number): string | null {
  if (prazoEntrega !== 'a_retirar' || !/^\d{4}-\d{2}-\d{2}$/.test(dataPedido)) return null
  return somarDiasCivil(dataPedido, diasRetirada)
}

/** Texto do prazo de retirada para a tela: '' sem prazo; avisa quando venceu e a mercadoria n??o saiu. */
export function textoPrazoRetirada(retirarAte: unknown, hoje: string, jaRetirado: boolean): string {
  const rotulo = rotuloAgendamento(retirarAte, null)
  if (!rotulo) return ''
  if (jaRetirado) return `${rotulo} (retirado)`
  if (String(retirarAte) < hoje) return `${rotulo} (prazo vencido)`
  if (retirarAte === hoje) return `${rotulo} (vence hoje)`
  return rotulo
}

function validadeValida(dias: number): boolean {
  return Number.isInteger(dias) && dias >= 1 && dias <= 365
}

/** Mensagem de erro, ou null se os par??metros podem ser gravados. */
export function validarParametrosVendas(bruto: unknown): string | null {
  const obj = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
  const dias = Number(obj.diasMaximoEntrega)
  if (!Number.isInteger(dias) || dias < 0 || dias > 365) {
    return 'A quantidade de dias m??ximo para entrega deve ser um n??mero inteiro de 0 a 365.'
  }
  if (obj.validadeOrcamentoDias !== undefined && !validadeValida(Number(obj.validadeOrcamentoDias))) {
    return 'A quantidade de dias para validade do or??amento deve ser um n??mero inteiro de 1 a 365.'
  }
  if (obj.diasRetirada !== undefined && !diasRetiradaValido(Number(obj.diasRetirada))) {
    return 'A quantidade de dias para o cliente retirar a mercadoria deve ser um n??mero inteiro de 0 a 365.'
  }
  if (obj.acaoRetiradaVencida !== undefined && !acaoValida(obj.acaoRetiradaVencida)) {
    return 'Escolha a a????o para quem n??o retira no prazo: bloquear e informar supervisor, ou devolver e gerar cr??dito.'
  }
  if (obj.horasEsperaPagamento !== undefined && !horasEsperaValida(Number(obj.horasEsperaPagamento))) {
    return `A quantidade de horas que o pedido espera o pagamento deve ser um n??mero inteiro de 0 a ${HORAS_ESPERA_PAGAMENTO_MAXIMO} (0 = n??o volta sozinho a or??amento).`
  }
  if (obj.permitirClienteSemCadastro !== undefined && typeof obj.permitirClienteSemCadastro !== 'boolean') {
    return 'Escolha se ?? permitido vender para cliente sem cadastro: sim ou n??o.'
  }
  if (obj.permitirVendaPessoaFisica !== undefined && typeof obj.permitirVendaPessoaFisica !== 'boolean') {
    return 'Escolha se ?? permitido vender para pessoa f??sica: sim ou n??o.'
  }
  return validarRegrasPagamento(obj.regrasPagamento)
}

export const MENSAGEM_CLIENTE_SEM_CADASTRO =
  'Venda s?? para cliente cadastrado: escolha o cliente em ???Buscar cliente??? (Configura????es ??? Vendas ??? Par??metros de vendas).'

/**
 * Cliente digitado (sem c??digo do cadastro) quando os par??metros n??o permitem.
 * `exigirCliente`: no fechamento/recebimento, or??amento sem cliente tamb??m ?? recusado.
 */
export function erroClienteSemCadastro(
  parametros: ParametrosVendas,
  orcamento: Record<string, unknown>,
  exigirCliente = false
): string | null {
  if (parametros.permitirClienteSemCadastro) return null
  const codigo = typeof orcamento.clienteCodigo === 'string' ? orcamento.clienteCodigo.trim() : ''
  if (codigo) return null
  const nome = typeof orcamento.clienteNome === 'string' ? orcamento.clienteNome.trim() : ''
  return nome || exigirCliente ? MENSAGEM_CLIENTE_SEM_CADASTRO : null
}

export const MENSAGEM_VENDA_PF_BLOQUEADA =
  'Venda para pessoa f??sica (CPF) n??o permitida: use um cliente com CNPJ (Configura????es ??? Vendas ??? Par??metros de vendas).'

export const MENSAGEM_CADASTRO_PF_BLOQUEADO =
  'Cadastro de pessoa f??sica (CPF) n??o permitido: cadastre o cliente com CNPJ (Configura????es ??? Vendas ??? Par??metros de vendas).'

/** Cliente do cadastro ?? pessoa f??sica: tipo PF, ou s?? CPF sem CNPJ (cadastro antigo sem tipo). */
export function ehPessoaFisica(cliente: Record<string, unknown> | { tipo?: string | null; cpf?: string | null; cnpj?: string | null }): boolean {
  const c = cliente as { tipo?: unknown; cpf?: unknown; cnpj?: unknown }
  if (c.tipo === 'PF') return true
  if (c.tipo === 'PJ') return false
  return !!String(c.cpf ?? '').replace(/\D/g, '') && !String(c.cnpj ?? '').replace(/\D/g, '')
}

/**
 * Venda para pessoa f??sica quando os par??metros n??o permitem. O cliente do or??amento ??
 * identificado pelo CPF/CNPJ (c??digo do cadastro ou documento digitado): CPF ?? recusado e,
 * sem documento, tamb??m (n??o d?? para saber se ?? empresa).
 * `exigirCliente`: no fechamento/recebimento, or??amento sem cliente tamb??m ?? recusado.
 */
export function erroVendaPessoaFisica(
  parametros: ParametrosVendas,
  orcamento: Record<string, unknown>,
  exigirCliente = false
): string | null {
  if (parametros.permitirVendaPessoaFisica) return null
  const documento = String(orcamento.clienteCodigo ?? '').replace(/\D/g, '') || String(orcamento.cnpj ?? '').replace(/\D/g, '')
  if (documento.length === 14) return null
  if (documento) return MENSAGEM_VENDA_PF_BLOQUEADA
  const nome = typeof orcamento.clienteNome === 'string' ? orcamento.clienteNome.trim() : ''
  return nome || exigirCliente ? MENSAGEM_VENDA_PF_BLOQUEADA : null
}

export function exigeAgendamento(prazoEntrega: unknown): boolean {
  return prazoEntrega === 'entregar'
}

export function rotuloPeriodoEntrega(periodo: unknown): string {
  return OPCOES_PERIODO_ENTREGA.find((o) => o.value === periodo)?.label ?? ''
}

/** Hoje em AAAA-MM-DD pelo rel??gio local (n??o UTC). */
export function hojeDataCivil(agora = new Date()): string {
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const dia = String(agora.getDate()).padStart(2, '0')
  return `${agora.getFullYear()}-${mes}-${dia}`
}

export function dataMaximaEntrega(hoje: string, diasMaximo: number): string {
  return somarDiasCivil(hoje, diasMaximo)
}

/** "10/12/2026 ??? Manh??" (ou '' se n??o agendado). */
export function rotuloAgendamento(data: unknown, periodo: unknown): string {
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return ''
  const [a, m, d] = data.split('-')
  const turno = rotuloPeriodoEntrega(periodo)
  return `${d}/${m}/${a}${turno ? ` ??? ${turno}` : ''}`
}

/**
 * Erro do agendamento, ou null se est?? ok. `hoje` em AAAA-MM-DD (data civil local).
 * S?? vale para "Entregar": nos outros tipos a data e o per??odo s??o ignorados.
 */
export function erroAgendamentoEntrega(
  prazoEntrega: unknown,
  dataEntrega: unknown,
  periodoEntrega: unknown,
  hoje: string,
  diasMaximo: number
): string | null {
  if (!exigeAgendamento(prazoEntrega)) return null
  const data = typeof dataEntrega === 'string' ? dataEntrega : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return 'Escolha a data da entrega.'
  if (data < hoje) return 'A data da entrega n??o pode ser antes de hoje.'
  const limite = dataMaximaEntrega(hoje, diasMaximo)
  if (data > limite) {
    return `A entrega pode ser agendada at?? ${rotuloAgendamento(limite, null)} (${diasMaximo} dias a partir de hoje).`
  }
  if (!OPCOES_PERIODO_ENTREGA.some((o) => o.value === periodoEntrega)) return 'Escolha o per??odo da entrega: manh?? ou tarde.'
  return null
}
