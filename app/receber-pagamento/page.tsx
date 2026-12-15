'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { HandCoins, Printer, Plus } from 'lucide-react'
import { ComprovanteRecebimento } from '@/components/receber-pagamento/comprovante-recebimento'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { BadgeStatus } from '@/components/ui/badge-status'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { Modal } from '@/components/ui/modal'
import { DetalheNota } from '@/components/notas-fiscais/detalhe-nota'
import type { NotaFiscal } from '@/lib/notas-fiscais'
import { useLiberacao, usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import {
  CHAVE_AVISO,
  FORMAS_PAGAMENTO_UI,
  FORMA_CREDITO_CLIENTE,
  fraseSeparacoes,
  rotuloFormaPagamento,
  type FormaPagamentoUi,
} from '@/lib/receber-pagamento-desenvolvimento'
import {
  formaPadraoDoOrcamento,
  formatarMoeda,
  itensDoOrcamento,
  parcelasOferecidas,
  totalLinhaOrcamento,
  type OrcamentoListaReceber,
  type OrcamentoRecebimento,
} from '@/lib/receber-pagamento-orcamento'
import { custoConhecido, normalizarRegrasPagamento, recusaFormaMaisCara, recusaFormaNoCaixa } from '@/lib/financeiro/regras-pagamento'
import {
  CONFIGURACAO_TEF_PADRAO,
  TEXTO_ESTADO_TEF,
  formaUsaTef,
  normalizarConfiguracaoTef,
  type ConfiguracaoTef,
  type DadosTef,
  type EstadoTef,
} from '@/lib/financeiro/tef'
import { criarClienteTef, novoIdTransacaoTef } from '@/lib/tef/cliente-tef'
import { classesCampo } from '@/components/ui/classes-campo'
import { nomeDoVendedor } from '@/lib/orcamento-layout'
import { useVendedores } from '@/hooks/use-vendedores'
import { clienteHttp } from '@/services/api'
import { cn } from '@/lib/utils'
import { TurnoCaixaCard, type TurnoCaixa } from '@/components/receber-pagamento/turno-caixa'
import {
  PagamentoDividido,
  cartaoDaParte,
  conferirPartesNaTela,
  lerReais,
  parteVazia,
  type ParteTela,
} from '@/components/receber-pagamento/pagamento-dividido'
import {
  calcularRecebiveisCartao,
  cartaoAceitaParcelas,
  cartaoDaBandeira,
  escolherCartao,
  rotuloCartao,
  tipoCartaoDaForma,
  type ConfigCartao,
  type RecebiveisCartao,
} from '@/lib/financeiro/recebimento-cartao'
import { useRouterComTransicao as useRouter } from '@/components/compartilhado/provedor-transicao-telas'

type FinanceiroDaVenda = {
  turnoCaixa: { numero: number } | null
  cartoes: (RecebiveisCartao & { nome: string })[]
  boletos: { codigo: string; vencimento: string; valor: number; linhaDigitavel: string }[]
}

function dataBr(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

function hojeIsoLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const arred2 = (v: number) => Math.round(v * 100) / 100
const reaisBr = (v: number) => v.toFixed(2).replace('.', ',')

/** Texto do que o recebimento gerou no financeiro (turno, receb??veis do cart??o, boletos). */
function fraseFinanceiro(f: FinanceiroDaVenda | undefined): string {
  if (!f) return ''
  const partes: string[] = []
  if (f.turnoCaixa) partes.push(`Dinheiro lan??ado no turno do caixa n?? ${f.turnoCaixa.numero}.`)
  for (const cartao of f.cartoes ?? []) {
    const datas = cartao.parcelas.map((p) => `${dataBr(p.vencimento)} ${formatarMoeda(p.valorLiquido)}`).join('; ')
    partes.push(
      `Cart??o ${cartao.nome} (${formatarMoeda(cartao.totalBruto)}): ${cartao.parcelas.length} conta(s) a receber da adquirente, reten????o ${formatarMoeda(cartao.totalRetido)}, l??quido ${formatarMoeda(cartao.totalLiquido)} (${datas}).`
    )
  }
  if (f.boletos.length) {
    const lista = f.boletos.map((b) => `${b.codigo} vence ${dataBr(b.vencimento)} ${formatarMoeda(b.valor)}, linha ${b.linhaDigitavel}`).join('; ')
    partes.push(`Boleto(s) de teste gerado(s): ${lista}.`)
  }
  return partes.join(' ')
}

/** Op????o do grupo "Forma de pagamento": r??dio nativo num cart??o, com a situa????o escrita. */
function OpcaoForma({
  id,
  rotulo,
  nota,
  marcada,
  bloqueada,
  aoEscolher,
}: {
  id: string
  rotulo: string
  /** Situa????o da forma: negociada, bloqueada (com o motivo curto), saldo??? */
  nota?: string
  marcada: boolean
  bloqueada?: boolean
  aoEscolher: () => void
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-14 cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm',
        marcada && 'border-primary bg-primary/5',
        bloqueada && 'cursor-not-allowed bg-muted/50 text-muted-foreground'
      )}
    >
      <input
        type="radio"
        id={id}
        name="receber-forma"
        value={id.replace('receber-forma-', '')}
        className="mt-0.5 size-4 accent-primary"
        checked={marcada}
        disabled={bloqueada}
        onChange={aoEscolher}
      />
      <span>
        <span className="font-medium">{rotulo}</span>
        {nota ? <span className={cn('block text-xs', bloqueada ? 'text-destructive' : 'text-muted-foreground')}>{nota}</span> : null}
      </span>
    </label>
  )
}

function ConteudoDaPagina() {
  const roteador = useRouter()
  const vendedores = useVendedores()
  const { perfil } = useSessaoDoUsuario()
  const podeCriar = usePermissao('vendas:create')
  const liberacaoTurno = useLiberacao('receber-pagamento', 'turno')
  const podeOperarTurno = podeCriar && liberacaoTurno
  const [lista, setLista] = useState<OrcamentoListaReceber[]>([])
  const [filtro, setFiltro] = useState('')
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [detalhe, setDetalhe] = useState<OrcamentoRecebimento | null>(null)
  const [forma, setForma] = useState<FormaPagamentoUi>('dinheiro')
  const [valorRecebido, setValorRecebido] = useState('')
  const [erro, setErro] = useState('')
  const [erroReceber, setErroReceber] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false)
  const [gravando, setGravando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [ultimaFormaPaga, setUltimaFormaPaga] = useState<string | null>(null)
  const [notaEmitida, setNotaEmitida] = useState<NotaFiscal | null>(null)
  const [turnoAberto, setTurnoAberto] = useState<TurnoCaixa | null>(null)
  const [versaoTurno, setVersaoTurno] = useState(0)
  const [cartoes, setCartoes] = useState<ConfigCartao[]>([])
  const [cartaoId, setCartaoId] = useState('')
  const [dividir, setDividir] = useState(false)
  const [partes, setPartes] = useState<ParteTela[]>([])
  // Forma "Cr??dito do cliente" sozinha: o cr??dito cobre o pedido inteiro.
  const [pagaComCredito, setPagaComCredito] = useState(false)
  // Parcelas do cart??o de cr??dito (o valor ?? o do or??amento em qualquer parcela).
  const [parcelas, setParcelas] = useState<number | null>(null)
  // TEF (pinpad): configura????o, situa????o da transa????o e conting??ncia (maquininha avulsa).
  const [configTef, setConfigTef] = useState<ConfiguracaoTef>(CONFIGURACAO_TEF_PADRAO)
  const [estadoTef, setEstadoTef] = useState<EstadoTef>('ocioso')
  const [mensagemTef, setMensagemTef] = useState('')
  const [transacaoTef, setTransacaoTef] = useState<string | null>(null)
  const [semTef, setSemTef] = useState(false)
  const [comprovanteTef, setComprovanteTef] = useState('')
  // Itens do or??amento ficam escondidos at?? o caixa pedir (tela mais limpa).
  const [mostrarItens, setMostrarItens] = useState(false)
  const clienteTef = useMemo(() => criarClienteTef(configTef), [configTef])

  useEffect(() => {
    clienteHttp
      .get<{ cartoes: ConfigCartao[] }>('/cartoes-pagamento')
      .then(({ data }) => setCartoes(data.cartoes ?? []))
      .catch(() => setCartoes([]))
    clienteHttp
      .get<{ tef: ConfiguracaoTef }>('/receber-pagamento/tef')
      .then(({ data }) => setConfigTef(normalizarConfiguracaoTef(data.tef)))
      .catch(() => setConfigTef(CONFIGURACAO_TEF_PADRAO))
  }, [])

  /** Volta o TEF ao estado inicial (troca de forma ou de or??amento). */
  function zerarTef() {
    setEstadoTef('ocioso')
    setMensagemTef('')
    setTransacaoTef(null)
    setSemTef(false)
    setComprovanteTef('')
  }

  const empresaNome = useMemo(() => {
    const empresaId = typeof window !== 'undefined' ? localStorage.getItem('empresaAtivaId') : null
    const empresas = perfil?.empresas ?? []
    const ativa = empresas.find((e) => e.company.id === empresaId) ?? empresas[0]
    return ativa?.company.name ?? 'Empresa'
  }, [perfil])

  const carregar = useCallback(() => {
    setCarregando(true)
    setErro('')
    clienteHttp
      .get<{ orcamentos: OrcamentoListaReceber[] }>('/receber-pagamento/a-receber')
      .then((aReceber) => setLista(aReceber.data.orcamentos ?? []))
      .catch((falha: unknown) => {
        setErro(extrairMensagemApi(falha, 'N??o foi poss??vel carregar os or??amentos.'))
      })
      .finally(() => setCarregando(false))
  }, [])

  useEffect(() => {
    const texto = sessionStorage.getItem(CHAVE_AVISO)
    if (texto) {
      sessionStorage.removeItem(CHAVE_AVISO)
      setAviso(texto)
    }
    carregar()
  }, [carregar])

  const filtrados = useMemo(() => {
    const termo = filtro.trim().toLowerCase()
    if (!termo) return lista
    return lista.filter((item) => item.numero.toLowerCase().includes(termo) || item.clienteNome.toLowerCase().includes(termo))
  }, [filtro, lista])

  // ????????? Regras de custo da forma (Par??metros de vendas) ?????????????????????????????????????????????????????????????????????
  const regras = useMemo(() => normalizarRegrasPagamento(detalhe?.regrasPagamento), [detalhe])
  const negociado = detalhe?.pagamentoNegociado ?? null
  const custos = detalhe?.custoCondicao ?? null
  const hoje = hojeIsoLocal()
  /** Recusa (texto) se a forma/parcelas custa mais para a empresa que o negociado. */
  const maisCaraQueNegociado = useCallback(
    (f: string, n: number | null) => recusaFormaMaisCara(regras, negociado, custos, f, n),
    [regras, negociado, custos]
  )

  // O valor do pedido vem do or??amento e n??o muda no caixa, em nenhuma forma ou parcela.
  const totalAReceber = detalhe?.total ?? 0
  const percentualDoOrcamento = Number(detalhe?.ajusteCondicaoPercentual) || 0
  // Cart??o: qual configura????o (bandeira/adquirente) e, no cr??dito, em quantas parcelas.
  const tipoCartao = tipoCartaoDaForma(forma)
  const cartoesDoTipo = useMemo(() => cartoes.filter((c) => c.tipo === tipoCartao && c.ativo !== false), [cartoes, tipoCartao])
  const parcelasDoCredito = !pagaComCredito && forma === 'cartao_credito' ? parcelas ?? 1 : null
  const cartaoEscolhido = escolherCartao(cartoesDoTipo, cartaoId, parcelasDoCredito ?? 1)
  const opcoesParcelas = detalhe && forma === 'cartao_credito' ? parcelasOferecidas(detalhe, cartaoEscolhido?.taxas ?? []) : []
  // Forma que vai para o comprovante.
  const formaDoComprovante: string = pagaComCredito ? FORMA_CREDITO_CLIENTE : forma
  /** Recusa (texto) se a forma n??o ?? a da condi????o e n??o pode substitu??-la (boleto, custo maior ou sem custo). */
  const foraDaCondicao = useCallback(
    (f: string, n: number | null) => (detalhe ? recusaFormaNoCaixa(regras, detalhe.formasPagamento, negociado, custos, f, n) : ''),
    [detalhe, regras, negociado, custos]
  )
  const recusaForma = foraDaCondicao(forma, parcelasDoCredito)
  // Custo para a empresa maior que o negociado (custos da condi????o): o vendedor ajusta o or??amento.
  const recusaMaisCara = detalhe ? maisCaraQueNegociado(forma, parcelasDoCredito) : ''

  /** Situa????o de cada forma no grupo: negociada, n??o aceita na condi????o ou mais cara que a negociada. */
  function situacaoDaForma(f: FormaPagamentoUi): { bloqueada: boolean; nota: string } {
    if (!detalhe) return { bloqueada: false, nota: '' }
    // Cr??dito: bloqueia o cart??o inteiro s?? se nem em 1x ele cabe no negociado.
    const n = f === 'cartao_credito' ? 1 : null
    const fora = foraDaCondicao(f, n)
    if (fora && f === 'boleto') return { bloqueada: true, nota: 'Bloqueada: boleto s?? quando a condi????o do or??amento ?? de boleto.' }
    if (fora && custos && custoConhecido(custos, f, n) === null) return { bloqueada: true, nota: 'Bloqueada: sem condi????o de pagamento cadastrada para esta forma.' }
    if (fora || maisCaraQueNegociado(f, n)) {
      return { bloqueada: true, nota: `Bloqueada: custa mais para a empresa que o negociado (${negociado?.rotulo}).` }
    }
    if (negociado?.forma === f) return { bloqueada: false, nota: `Negociado no or??amento${f === 'cartao_credito' && negociado.parcelas ? ` (at?? ${negociado.parcelas}x)` : ''}.` }
    return { bloqueada: false, nota: '' }
  }

  // Cart??o: quanto fica retido pela adquirente.
  const previaCartao =
    tipoCartao && cartaoEscolhido && totalAReceber > 0 ? calcularRecebiveisCartao(cartaoEscolhido, totalAReceber, parcelasDoCredito ?? 1, hoje) : null
  const recusaCartao = !tipoCartao
    ? ''
    : !cartaoEscolhido
      ? `Nenhum cart??o de ${tipoCartao === 'debito' ? 'd??bito' : 'cr??dito'} ativo. Cadastre em Configura????es ??? Financeiro ??? Cart??es de pagamento.`
      : previaCartao && 'erro' in previaCartao
        ? previaCartao.erro
        : ''
  const recusaDinheiro = forma === 'dinheiro' && !turnoAberto ? 'Abra o turno do caixa (no alto da tela) para receber em dinheiro.' : ''

  const recebidoEmDinheiro = lerReais(valorRecebido)
  const troco = forma === 'dinheiro' && Number.isFinite(recebidoEmDinheiro) ? Math.max(0, arred2(recebidoEmDinheiro - totalAReceber)) : 0

  // Pagamento dividido (at?? 3 formas): o mesmo total do or??amento.
  const totalDividido = totalAReceber
  const creditoDisponivel = detalhe?.creditoDisponivel ?? 0
  const creditoBloqueado = detalhe?.creditoBloqueado ?? 0
  const problemasDividido = useMemo(() => {
    if (!dividir || !detalhe) return []
    // Cr??dito do cliente vale em qualquer condi????o.
    const recusas = partes
      .map((p) => (p.forma === FORMA_CREDITO_CLIENTE ? '' : foraDaCondicao(p.forma, p.forma === 'cartao_credito' ? p.numeroParcelas : null)))
      .filter(Boolean)
    const { problemas } = conferirPartesNaTela(partes, totalDividido, cartoes, !!turnoAberto, hoje, creditoDisponivel, maisCaraQueNegociado)
    return [...new Set([...recusas, ...problemas])]
  }, [dividir, detalhe, partes, totalDividido, cartoes, turnoAberto, creditoDisponivel, maisCaraQueNegociado, foraDaCondicao, hoje])

  // Cr??dito do cliente neste pagamento e o saldo que continua com ele (baixa parcial).
  const creditoNasPartes = dividir && partes.some((p) => p.forma === FORMA_CREDITO_CLIENTE)
  const creditoNoPagamento = pagaComCredito
    ? totalDividido
    : dividir
      ? partes.reduce((s, p) => (p.forma === FORMA_CREDITO_CLIENTE && Number.isFinite(lerReais(p.valor)) ? s + lerReais(p.valor) : s), 0)
      : 0
  const saldoCreditoDepois = Math.max(0, arred2(creditoDisponivel - creditoNoPagamento))
  const creditoCobreTudo = creditoDisponivel + 0.005 >= totalDividido

  function escolherForma(f: FormaPagamentoUi) {
    setDividir(false)
    setPagaComCredito(false)
    setErroReceber('')
    zerarTef()
    setForma(f)
  }

  function escolherDividir() {
    setDividir(true)
    setPagaComCredito(false)
    setErroReceber('')
    zerarTef()
    setPartes([{ ...parteVazia(forma), valor: '' }, parteVazia(forma === 'dinheiro' ? 'pix' : 'dinheiro')])
  }

  /**
   * Cr??dito do cliente como forma de pagamento. Cobre o pedido: paga sozinho (o que sobra
   * continua de cr??dito). N??o cobre: vira a primeira parte e o resto vai na forma escolhida.
   */
  function usarCreditoDoCliente(orc: OrcamentoRecebimento, formaDoResto: FormaPagamentoUi, valorPedido?: number) {
    const total = orc.total
    const disponivel = orc.creditoDisponivel ?? 0
    const valor = arred2(Math.min(valorPedido ?? disponivel, disponivel, total))
    if (!(valor > 0)) return
    const resto = arred2(total - valor)
    setErroReceber('')
    if (resto <= 0) {
      setDividir(false)
      setPartes([])
      setPagaComCredito(true)
      return
    }
    setPagaComCredito(false)
    setDividir(true)
    setPartes([
      { ...parteVazia(FORMA_CREDITO_CLIENTE), valor: reaisBr(valor) },
      { ...parteVazia(formaDoResto), valor: reaisBr(resto) },
    ])
  }

  // TEF: cart??o numa forma s?? passa no pinpad (salvo conting??ncia). O dividido com cart??o
  // ainda n??o passa pelo TEF: s?? em conting??ncia, se a configura????o permitir.
  const usaTef = configTef.ativo && formaUsaTef(forma) && !dividir && !pagaComCredito && !semTef
  const dividirComCartao = dividir && partes.some((p) => formaUsaTef(p.forma))
  const contingenciaTef = configTef.ativo && ((formaUsaTef(forma) && !dividir && !pagaComCredito && semTef) || dividirComCartao)
  const tefEmAndamento = estadoTef === 'aguardando_cartao' || estadoTef === 'processando'

  // O que falta para receber, escrito ao lado do bot??o.
  const motivoBloqueio = (() => {
    if (!detalhe) return ''
    if (!podeCriar) return 'Voc?? n??o tem permiss??o para receber pagamentos.'
    if (dividirComCartao && configTef.ativo && !configTef.permitirContingencia) {
      return 'Pagamento dividido com cart??o ainda n??o passa pelo TEF e a conting??ncia est?? desligada (Configura????es ??? Integra????es ??? TEF).'
    }
    if (dividir) return problemasDividido[0] ?? ''
    if (pagaComCredito) return creditoCobreTudo ? '' : 'O cr??dito do cliente n??o cobre o pedido.'
    if (recusaForma || recusaMaisCara || recusaCartao || recusaDinheiro) return recusaForma || recusaMaisCara || recusaCartao || recusaDinheiro
    if (forma === 'dinheiro' && !(Number.isFinite(recebidoEmDinheiro) && recebidoEmDinheiro + 0.0001 >= totalAReceber)) {
      return `Informe o valor recebido em dinheiro: ${formatarMoeda(totalAReceber)} ou mais.`
    }
    return ''
  })()
  const podeReceber = !!detalhe && !motivoBloqueio

  async function carregarDetalhe(id: string, condicao: string) {
    setCarregandoDetalhe(true)
    setErroReceber('')
    setSelecionadoId(id)
    setUltimaFormaPaga(null)
    setMostrarItens(false)
    zerarTef()
    try {
      const { data } = await clienteHttp.get<{ orcamento: OrcamentoRecebimento }>(`/receber-pagamento/orcamentos/${id}`)
      const orc = data.orcamento
      setDetalhe(orc)
      const cond = condicao || orc.condicaoPagamento
      const neg = orc.pagamentoNegociado ?? null
      // Abre na forma combinada; se ela ficou mais cara que o negociado, abre na negociada.
      let formaPadrao = formaPadraoDoOrcamento(cond, orc.formasPagamento ?? [])
      const regrasDoOrc = normalizarRegrasPagamento(orc.regrasPagamento)
      const parcelasPadrao = orc.parcelasEscolhidas ?? null
      // O vendedor escolheu as parcelas do cr??dito: o caixa j?? abre no cart??o de cr??dito.
      if (parcelasPadrao && neg?.forma === 'cartao_credito') formaPadrao = 'cartao_credito'
      if (neg && recusaFormaMaisCara(regrasDoOrc, neg, orc.custoCondicao, formaPadrao, formaPadrao === 'cartao_credito' ? parcelasPadrao ?? 1 : null)) {
        const daNegociada = FORMAS_PAGAMENTO_UI.find((f) => f.valor === neg.forma)?.valor
        if (daNegociada) formaPadrao = daNegociada
      }
      setForma(formaPadrao)
      setValorRecebido(reaisBr(orc.total))
      setParcelas(parcelasPadrao)
      setDividir(false)
      setPartes([])
      setPagaComCredito(false)
      // O vendedor marcou "Usar cr??dito do cliente" no or??amento: j?? abre com o cr??dito.
      if ((orc.creditoUsado ?? 0) > 0 && (orc.creditoDisponivel ?? 0) > 0) {
        usarCreditoDoCliente(orc, formaPadrao, orc.creditoUsado)
      }
    } catch (falha: unknown) {
      setDetalhe(null)
      setErroReceber(extrairMensagemApi(falha, 'N??o foi poss??vel abrir o or??amento.'))
    } finally {
      setCarregandoDetalhe(false)
    }
  }

  async function receberPagamento() {
    if (!detalhe || !podeReceber || tefEmAndamento) return
    setGravando(true)
    setErroReceber('')
    // TEF aprovado nesta tentativa: se a venda n??o for gravada, a transa????o ?? desfeita.
    let tefAprovado: string | null = null
    try {
      const corpo: {
        formaPagamento?: FormaPagamentoUi
        origem: 'caixa'
        valorRecebido?: number
        numeroParcelas?: number
        cartaoId?: string
        pagamentos?: { forma: string; valor: number; cartaoId?: string; numeroParcelas?: number; valorRecebido?: number }[]
        tef?: Omit<DadosTef, 'provedor' | 'aprovadoEm'>
        contingenciaTef?: boolean
      } = dividir
        ? {
            origem: 'caixa',
            pagamentos: partes.map((p) => {
              const valor = lerReais(p.valor)
              const cartao = cartaoDaParte(p, cartoes)
              return {
                forma: p.forma,
                valor,
                ...(cartao ? { cartaoId: cartao.id } : {}),
                ...(p.forma === 'cartao_credito' ? { numeroParcelas: p.numeroParcelas } : {}),
                ...(p.forma === 'dinheiro' && p.valorRecebido.trim() ? { valorRecebido: lerReais(p.valorRecebido) } : {}),
              }
            }),
          }
        : pagaComCredito
          ? { origem: 'caixa', pagamentos: [{ forma: FORMA_CREDITO_CLIENTE, valor: totalDividido }] }
          : { formaPagamento: forma, origem: 'caixa' }
      const umaForma = !dividir && !pagaComCredito
      const formaPaga = dividir ? partes.map((p) => p.forma).join('+') : formaDoComprovante
      if (umaForma && parcelasDoCredito) corpo.numeroParcelas = parcelasDoCredito
      if (umaForma && tipoCartao && cartaoEscolhido) corpo.cartaoId = cartaoEscolhido.id
      if (umaForma && forma === 'dinheiro') corpo.valorRecebido = recebidoEmDinheiro
      const fraseCredito =
        creditoNoPagamento > 0
          ? `Cr??dito do cliente usado: ${formatarMoeda(creditoNoPagamento)}. Saldo de cr??dito que fica para o cliente: ${formatarMoeda(saldoCreditoDepois)}.`
          : ''
      if (contingenciaTef) corpo.contingenciaTef = true

      // 1?? fase do TEF: o cliente passa o cart??o no pinpad.
      if (usaTef && formaUsaTef(forma)) {
        const transacaoId = novoIdTransacaoTef()
        setTransacaoTef(transacaoId)
        setMensagemTef('')
        setEstadoTef('aguardando_cartao')
        const resposta = await clienteTef.iniciar(
          { transacaoId, forma, valor: totalAReceber, parcelas: parcelasDoCredito ?? 1, referencia: `Or??amento ${detalhe.numero}` },
          (estado, mensagem) => {
            setEstadoTef(estado)
            setMensagemTef(mensagem ?? '')
          }
        )
        setEstadoTef(resposta.estado)
        setMensagemTef(resposta.mensagem ?? '')
        if (resposta.estado !== 'aprovada') return
        tefAprovado = transacaoId
        setComprovanteTef(resposta.comprovanteCliente)
        // A bandeira vem do pinpad: o receb??vel usa o cart??o cadastrado dela (sem cadastro, a escolha autom??tica).
        const daBandeira = cartaoDaBandeira(cartoesDoTipo, resposta.bandeira, parcelasDoCredito ?? 1)
        if (daBandeira) corpo.cartaoId = daBandeira.id
        corpo.tef = {
          transacaoId,
          nsu: resposta.nsu,
          codigoAutorizacao: resposta.codigoAutorizacao,
          bandeira: resposta.bandeira,
          comprovanteCliente: resposta.comprovanteCliente,
          comprovanteLoja: resposta.comprovanteLoja,
        }
      }

      const { data } = await clienteHttp.post<{
        venda: { separacoes: number[]; numero?: number; nota?: NotaFiscal | null; avisoNota?: string | null; financeiro?: FinanceiroDaVenda }
      }>(`/receber-pagamento/orcamentos/${detalhe.id}`, corpo)
      // 2?? fase do TEF: venda gravada ??? confirma a transa????o.
      let fraseTef = corpo.tef ? `TEF aprovado: NSU ${corpo.tef.nsu}, autoriza????o ${corpo.tef.codigoAutorizacao}${corpo.tef.bandeira ? `, ${corpo.tef.bandeira}` : ''}.` : ''
      if (tefAprovado) {
        const confirmada = await clienteTef.confirmar(tefAprovado).then(
          () => true,
          () => false
        )
        if (!confirmada) fraseTef += ' Aten????o: o TEF n??o confirmou a transa????o; confira no sistema do TEF antes de liberar o cliente.'
        tefAprovado = null
      }
      if (corpo.contingenciaTef) fraseTef = 'Cart??o recebido em conting??ncia (maquininha avulsa, sem TEF).'
      setUltimaFormaPaga(formaPaga)
      const v = data.venda
      // Entrega no ato: a nota sai no pagamento e ?? impressa aqui. Sen??o, sai na sa??da do estoque.
      setAviso(
        [
          v.numero ? `Pagamento recebido. Pedido de venda n?? ${v.numero} criado.` : 'Pagamento recebido.',
          fraseTef,
          v.nota ? `Nota fiscal n?? ${v.nota.numero} emitida.` : v.avisoNota ?? '',
          fraseFinanceiro(v.financeiro),
          fraseCredito,
          fraseSeparacoes(v.separacoes ?? []),
        ]
          .filter(Boolean)
          .join(' ')
      )
      carregar()
      if (formaPaga.split('+').includes('dinheiro')) setVersaoTurno((n) => n + 1)
      if (v.nota) {
        setNotaEmitida(v.nota)
        window.setTimeout(() => window.print(), 400)
      } else {
        window.setTimeout(() => window.print(), 300)
      }
    } catch (falha: unknown) {
      const motivo = extrairMensagemApi(falha, 'N??o foi poss??vel receber o pagamento.')
      if (tefAprovado) {
        // A venda n??o foi gravada: desfaz o TEF para o cliente n??o ser cobrado.
        const desfeita = await clienteTef.desfazer(tefAprovado).then(
          () => true,
          () => false
        )
        setEstadoTef(desfeita ? 'cancelada' : 'erro')
        setMensagemTef(
          desfeita
            ? 'A venda n??o foi gravada e a transa????o TEF foi desfeita: o cliente n??o foi cobrado.'
            : 'A venda n??o foi gravada e o TEF n??o respondeu ao desfazimento: estorne a transa????o no sistema do TEF.'
        )
      }
      setErroReceber(motivo)
    } finally {
      setGravando(false)
    }
  }

  async function cancelarNoPinpad() {
    if (!transacaoTef) return
    await clienteTef.cancelar(transacaoTef).catch(() => undefined)
    setMensagemTef('Cancelamento pedido ao pinpad???')
  }

  const pago = !!ultimaFormaPaga
  const totalDoPagamento = totalAReceber

  return (
    <div className="min-w-0 space-y-6">
      <TituloPagina caminho="Vendas > Receber pagamento" subtitulo="Escolha o or??amento, confira a forma negociada e receba.">
        Receber pagamento
      </TituloPagina>

      {aviso ? (
        <p className="rounded-md border border-emerald-600/40 bg-emerald-50 p-3 text-sm text-foreground dark:bg-emerald-950/30" role="status">
          {aviso}
        </p>
      ) : null}

      <TurnoCaixaCard podeOperar={podeOperarTurno}aoMudar={setTurnoAberto} versao={versaoTurno} />

      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <CardPadrao
          titulo={carregando || erro ? 'A receber' : `A receber (${filtrados.length})`}
          acoes={
            podeCriar ? (
              <Button type="button" variant="outline" onClick={() => roteador.push('/receber-pagamento/totem')}>
                <Plus className="mr-1 size-4 inline" />
                Abrir totem
              </Button>
            ) : null
          }
        >
          <InputPadrao
            rotulo="Buscar or??amento"
            id="receber-buscar"
            name="receber-buscar"
            value={filtro}
            onChange={(evento) => setFiltro(evento.target.value)}
            placeholder="N??mero ou cliente"
            className="mb-4 print:hidden"
          />
          {erro ? (
            <div className="space-y-2">
              <p className="text-sm text-destructive" role="alert">
                {erro}
              </p>
              <Button type="button" variant="outline" onClick={carregar}>
                Tentar de novo
              </Button>
            </div>
          ) : carregando ? (
            <p className="text-sm text-muted-foreground">Carregando???</p>
          ) : filtrados.length === 0 ? (
            <p className="text-sm text-muted-foreground">{filtro.trim() ? 'Nenhum or??amento com essa busca.' : 'Nenhum or??amento a receber.'}</p>
          ) : (
            <div className="min-w-0">
              <table className="w-full text-sm">
                <caption className="sr-only">Or??amentos a receber</caption>
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="px-2 py-2 font-medium">N??</th>
                    <th className="px-2 py-2 font-medium">Data</th>
                    <th className="px-2 py-2 font-medium">Cliente</th>
                    <th className="px-2 py-2 text-right font-medium">Total</th>
                    <th className="px-2 py-2 font-medium">
                      <span className="sr-only">A????o</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((item) => {
                    const aberto = selecionadoId === item.id
                    return (
                      <tr
                        key={item.id}
                        className={cn('cursor-pointer border-b border-border/70 hover:bg-muted/50', aberto && 'bg-primary/10 hover:bg-primary/10')}
                        onClick={() => void carregarDetalhe(item.id, item.condicaoPagamento)}
                      >
                        <td className="px-2 py-3 font-medium">{item.numero}</td>
                        <td className="px-2 py-3 whitespace-nowrap">{dataBr(item.data)}</td>
                        <td className="px-2 py-3">
                          {item.clienteNome}
                          {item.chamadoAtendente ? (
                            <span className="ml-2 inline-block">
                              <BadgeStatus variante="pendente">Chamou o atendente</BadgeStatus>
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-3 text-right whitespace-nowrap">{formatarMoeda(item.total)}</td>
                        <td className="px-2 py-2 text-right">
                          {aberto ? (
                            <BadgeStatus variante="ativo">Aberto</BadgeStatus>
                          ) : (
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-9 w-9"
                              name={`receber-abrir-${item.numero}`}
                              aria-label={`Receber or??amento ${item.numero}`}
                              title={`Receber or??amento ${item.numero}`}
                              onClick={(evento) => {
                                evento.stopPropagation()
                                void carregarDetalhe(item.id, item.condicaoPagamento)
                              }}
                            >
                              <HandCoins className="h-4 w-4" aria-hidden />
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardPadrao>

        <CardPadrao titulo={detalhe ? `Or??amento ${detalhe.numero}` : 'Pagamento'}>
          {carregandoDetalhe ? (
            <p className="text-sm text-muted-foreground">Carregando???</p>
          ) : !detalhe ? (
            erroReceber ? (
              <p className="text-sm text-destructive" role="alert">
                {erroReceber}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Clique no or??amento (ou no bot??o de receber da linha), na lista ao lado, para abri-lo aqui.</p>
            )
          ) : (
            <>
              <div className="space-y-5 print:hidden">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold">{detalhe.clienteNome}</p>
                    <p className="text-sm text-muted-foreground">
                      {dataBr(detalhe.data)} ?? Vendedor: {nomeDoVendedor(detalhe.vendedorId, vendedores)}
                    </p>
                  </div>
                  <div className="rounded-md bg-muted px-4 py-2 text-right">
                    <p className="text-xs text-muted-foreground">Total a receber</p>
                    <p className="text-xl font-bold text-primary" role="status">
                      {formatarMoeda(totalDoPagamento)}
                    </p>
                  </div>
                </div>

                <p className="text-sm" id="receber-condicao-orcamento">
                  <span className="text-muted-foreground">Condi????o de pagamento: </span>
                  <strong>{detalhe.condicaoPagamentoNome || 'sem condi????o cadastrada'}</strong>
                </p>

                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    name="receber-mostrar-itens"
                    aria-expanded={mostrarItens}
                    aria-controls="receber-itens"
                    onClick={() => setMostrarItens((v) => !v)}
                  >
                    {mostrarItens ? 'Esconder itens' : `Mostrar itens (${detalhe.itens?.length ?? 0})`}
                  </Button>
                  {mostrarItens ? (
                  <div id="receber-itens" className="mt-3">
                  <h3 className="mb-2 text-sm font-semibold">Itens</h3>
                  <ul className="space-y-2 text-sm">
                    {itensDoOrcamento(detalhe).map((item, i) => (
                      <li key={item.id ?? i} className="flex justify-between gap-2 border-b border-border/60 pb-1">
                        <span>
                          {item.descricao || item.codigo} ?? {item.quantidade} ?? {formatarMoeda(item.precoUnitario)}
                        </span>
                        <span className="whitespace-nowrap">{formatarMoeda(totalLinhaOrcamento(item))}</span>
                      </li>
                    ))}
                  </ul>
                  <p role="status" className="mt-2 text-sm text-muted-foreground">
                    Valor do or??amento
                    {percentualDoOrcamento
                      ? `, com ${percentualDoOrcamento > 0 ? 'acr??scimo' : 'desconto'} de ${Math.abs(percentualDoOrcamento).toLocaleString('pt-BR')}% da condi????o negociada`
                      : ''}
                    . N??o muda no caixa, em nenhuma forma de pagamento.
                  </p>
                  </div>
                  ) : null}
                </div>

                {pago ? (
                  <p className="rounded-md border border-emerald-600/40 bg-emerald-50 p-3 text-sm font-medium dark:bg-emerald-950/30" role="status">
                    Pagamento recebido em {rotuloFormaPagamento(ultimaFormaPaga)}. O comprovante est?? abaixo.
                  </p>
                ) : (
                  <>
                    {creditoDisponivel > 0 || creditoBloqueado > 0 ? (
                      <div className="space-y-1 rounded-md border border-emerald-600/40 bg-emerald-50 p-3 text-sm dark:bg-emerald-950/30" role="status">
                        {creditoDisponivel > 0 ? (
                          <p>
                            O cliente tem <strong>{formatarMoeda(creditoDisponivel)}</strong> de cr??dito (devolu????o).{' '}
                            {creditoCobreTudo
                              ? `Cobre o pedido; sobram ${formatarMoeda(Math.max(0, arred2(creditoDisponivel - totalDividido)))} de cr??dito.`
                              : `N??o cobre o pedido: faltam ${formatarMoeda(arred2(totalDividido - creditoDisponivel))}, que v??o em outra forma de pagamento.`}
                          </p>
                        ) : null}
                        {creditoBloqueado > 0 ? (
                          <p>
                            <strong>{formatarMoeda(creditoBloqueado)}</strong> de cr??dito do cliente n??o podem ser usados neste or??amento: vieram de
                            venda paga em forma mais cara que a negociada{negociado ? ` (${negociado.rotulo})` : ''}.
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    <fieldset>
                      <legend className="mb-2 text-sm font-semibold">Forma de pagamento</legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {FORMAS_PAGAMENTO_UI.map((opcao) => {
                          const situacao = situacaoDaForma(opcao.valor)
                          return (
                            <OpcaoForma
                              key={opcao.valor}
                              id={`receber-forma-${opcao.valor}`}
                              rotulo={opcao.rotulo}
                              nota={situacao.nota}
                              bloqueada={situacao.bloqueada}
                              marcada={!dividir && !pagaComCredito && forma === opcao.valor}
                              aoEscolher={() => escolherForma(opcao.valor)}
                            />
                          )
                        })}
                        {creditoDisponivel > 0 ? (
                          <OpcaoForma
                            id="receber-forma-credito_cliente"
                            rotulo={`Cr??dito do cliente (${formatarMoeda(creditoDisponivel)})`}
                            nota={creditoCobreTudo ? 'Paga o pedido inteiro; o que sobra continua de cr??dito.' : 'N??o cobre o pedido: o resto vai em outra forma.'}
                            marcada={pagaComCredito || creditoNasPartes}
                            aoEscolher={() => usarCreditoDoCliente(detalhe, forma)}
                          />
                        ) : null}
                        <OpcaoForma
                          id="receber-forma-dividir"
                          rotulo="Dividir em at?? 3 formas"
                          nota="Ex.: dinheiro e cart??o, ou dois cart??es."
                          marcada={dividir && !creditoNasPartes}
                          aoEscolher={escolherDividir}
                        />
                      </div>
                    </fieldset>

                    {dividir ? (
                      <div>
                        <p className="text-sm text-muted-foreground">Divida o total de {formatarMoeda(totalDividido)} em at?? 3 formas.</p>
                        <PagamentoDividido
                          partes={partes}
                          aoMudar={setPartes}
                          total={totalDividido}
                          cartoes={cartoes}
                          parcelasMaximas={detalhe.formasPagamento?.length ? Number(detalhe.parcelasCredito) || 0 : 0}
                          hoje={hoje}
                          creditoDisponivel={creditoDisponivel}
                        />
                        {partes.some((p) => p.forma === 'boleto') ? (
                          <p className="mt-2 text-sm text-muted-foreground">
                            A parte em boleto sai pelo par??metro padr??o de Configura????es ??? Integra????es ??? Boleto (s?? homologa????o).
                          </p>
                        ) : null}
                        {creditoNoPagamento > 0 ? (
                          <p className="mt-2 text-sm" role="status">
                            Cr??dito do cliente usado: <strong>{formatarMoeda(creditoNoPagamento)}</strong>. Saldo de cr??dito que fica para o cliente:{' '}
                            <strong>{formatarMoeda(saldoCreditoDepois)}</strong>.
                          </p>
                        ) : null}
                        {problemasDividido.length ? (
                          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-destructive" role="alert">
                            {problemasDividido.map((t) => (
                              <li key={t}>{t}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ) : pagaComCredito ? (
                      <div className="space-y-1 text-sm" role="status">
                        <p>
                          Cr??dito dispon??vel do cliente: <strong>{formatarMoeda(creditoDisponivel)}</strong>
                        </p>
                        <p>
                          Cr??dito usado neste pedido: <strong>{formatarMoeda(totalDividido)}</strong>
                        </p>
                        <p>
                          Saldo de cr??dito que fica para o cliente: <strong>{formatarMoeda(saldoCreditoDepois)}</strong>
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {forma === 'cartao_credito' && opcoesParcelas.length ? (
                          <div className="max-w-md space-y-1">
                            <label htmlFor="receber-parcelas-credito" className="text-sm font-medium">
                              Parcelas no cr??dito
                            </label>
                            <select
                              id="receber-parcelas-credito"
                              name="receber-parcelas-credito"
                              className={classesCampo}
                              value={String(parcelasDoCredito ?? 1)}
                              onChange={(e) => setParcelas(Number(e.target.value))}
                            >
                              {/* S?? a condi????o e o custo dela travam parcelas; a bandeira n??o. */}
                              {opcoesParcelas.map(({ numeroParcelas: n }) => {
                                const maisCara = !!maisCaraQueNegociado('cartao_credito', n)
                                return (
                                  <option key={n} value={String(n)} disabled={maisCara}>
                                    {n}x de {formatarMoeda(arred2(totalAReceber / n))} (total {formatarMoeda(totalAReceber)})
                                    {maisCara ? ' ??? bloqueado: custo maior que o negociado' : ''}
                                  </option>
                                )
                              })}
                            </select>
                            <p className="text-xs text-muted-foreground">
                              O total ?? o do or??amento em qualquer parcela. Parcelas de custo maior para a empresa que o negociado ficam
                              bloqueadas: o vendedor precisa ajustar o or??amento.
                            </p>
                          </div>
                        ) : null}

                        {tipoCartao && usaTef ? (
                          <p className="text-sm text-muted-foreground" role="status">
                            A bandeira vem do pinpad ao passar o cart??o.
                          </p>
                        ) : null}
                        {/* Bandeira manual s?? na maquininha avulsa (sem TEF ou em conting??ncia); com TEF, vem do pinpad. */}
                        {tipoCartao && !usaTef && cartoesDoTipo.length ? (
                          <div className="max-w-md space-y-1">
                            <label htmlFor="receber-cartao" className="text-sm font-medium">
                              Cart??o (bandeira e adquirente)
                            </label>
                            <select
                              id="receber-cartao"
                              name="receber-cartao"
                              className={classesCampo}
                              value={cartaoEscolhido?.id ?? ''}
                              onChange={(e) => setCartaoId(e.target.value)}
                            >
                              {cartoesDoTipo.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {rotuloCartao(c)}
                                  {cartaoAceitaParcelas(c, parcelasDoCredito ?? 1) ? '' : ` ??? sem taxa cadastrada para ${parcelasDoCredito ?? 1}x`}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                        {!usaTef && previaCartao && !('erro' in previaCartao) ? (
                          <p className="text-sm text-muted-foreground" role="status">
                            Reten????o do cart??o: {previaCartao.taxa.taxaPercentual.toLocaleString('pt-BR')}%
                            {previaCartao.taxa.valorFixo ? ` + ${formatarMoeda(previaCartao.taxa.valorFixo)}` : ''} ={' '}
                            {formatarMoeda(previaCartao.totalRetido)}. A adquirente paga {formatarMoeda(previaCartao.totalLiquido)}:{' '}
                            {previaCartao.parcelas.map((p) => `${dataBr(p.vencimento)} ${formatarMoeda(p.valorLiquido)}`).join('; ')}.
                            {previaCartao.aviso ? <span className="mt-1 block text-amber-700 dark:text-amber-400">Aten????o: {previaCartao.aviso}</span> : null}
                          </p>
                        ) : null}
                        {forma === 'boleto' ? (
                          <p className="text-sm text-muted-foreground">
                            Ao receber, o boleto sai pelo par??metro padr??o de Configura????es ??? Integra????es ??? Boleto (s?? homologa????o: n??meros de teste,
                            sem registro no banco).
                          </p>
                        ) : null}

                        {forma === 'dinheiro' ? (
                          <div className="grid gap-3 sm:grid-cols-2">
                            <InputPadrao
                              rotulo="Valor recebido em dinheiro (R$)"
                              id="receber-valor-recebido"
                              name="receber-valor-recebido"
                              inputMode="decimal"
                              value={valorRecebido}
                              onChange={(evento) => setValorRecebido(evento.target.value)}
                            />
                            <InputPadrao
                              rotulo="Troco"
                              id="receber-troco"
                              name="receber-troco"
                              value={formatarMoeda(troco)}
                              readOnly
                              className="bg-muted font-semibold"
                            />
                          </div>
                        ) : null}
                      </div>
                    )}

                    {configTef.ativo && formaUsaTef(forma) && !dividir && !pagaComCredito ? (
                      <div className="space-y-2 text-sm">
                        {/* Compacto: a situa????o do pinpad s?? aparece quando h?? algo a dizer (passando, aprovado, negado???). */}
                        {semTef ? (
                          <p role="status" className="text-muted-foreground">Passe o cart??o na POS e depois clique em Receber.</p>
                        ) : estadoTef === 'ocioso' ? null : (
                          <p
                            role="status"
                            aria-live="polite"
                            className={cn(
                              estadoTef === 'aprovada' && 'font-medium text-emerald-700 dark:text-emerald-400',
                              (estadoTef === 'negada' || estadoTef === 'erro') && 'font-medium text-destructive'
                            )}
                          >
                            TEF: {TEXTO_ESTADO_TEF[estadoTef]}
                            {mensagemTef ? ` ${mensagemTef}` : ''}
                          </p>
                        )}
                        {!semTef && (estadoTef === 'negada' || estadoTef === 'erro' || estadoTef === 'cancelada') ? (
                          <p className="text-muted-foreground">Clique em Receber para passar o cart??o de novo, ou escolha outra forma de pagamento.</p>
                        ) : null}
                        {tefEmAndamento ? (
                          <Button type="button" variant="outline" name="receber-tef-cancelar" onClick={() => void cancelarNoPinpad()}>
                            Cancelar no pinpad
                          </Button>
                        ) : null}
                        {configTef.permitirContingencia && !tefEmAndamento ? (
                          <label htmlFor="receber-sem-tef" className="flex w-fit cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              id="receber-sem-tef"
                              name="receber-sem-tef"
                              className="h-4 w-4"
                              checked={semTef}
                              onChange={(e) => {
                                setSemTef(e.target.checked)
                                setEstadoTef('ocioso')
                                setMensagemTef('')
                              }}
                            />
                            <span>TEF com problema, passar na POS</span>
                          </label>
                        ) : null}
                      </div>
                    ) : null}
                    {dividirComCartao && configTef.ativo && configTef.permitirContingencia ? (
                      <p className="text-sm text-muted-foreground" role="status">
                        Pagamento dividido com cart??o ainda n??o passa pelo TEF: as partes em cart??o v??o na maquininha avulsa (conting??ncia).
                      </p>
                    ) : null}

                    {erroReceber ? (
                      <p className="text-sm text-destructive" role="alert">
                        {erroReceber}
                      </p>
                    ) : null}
                    {motivoBloqueio && !dividir ? (
                      <p className="text-sm text-destructive" role="alert">
                        Ainda n??o d?? para receber: {motivoBloqueio}
                      </p>
                    ) : null}
                  </>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  {pago ? null : (
                    <BotaoPrimario type="button" name="receber-confirmar" disabled={gravando || !podeReceber} onClick={() => void receberPagamento()}>
                      {tefEmAndamento
                        ? 'Aguardando o pinpad???'
                        : gravando
                          ? 'Recebendo???'
                          : usaTef
                            ? `Receber ${formatarMoeda(totalDoPagamento)} no TEF`
                            : `Receber ${formatarMoeda(totalDoPagamento)}`}
                    </BotaoPrimario>
                  )}
                  <Button type="button" variant="outline" name="receber-imprimir" onClick={() => window.print()}>
                    <Printer className="mr-1 size-4" />
                    {pago ? 'Imprimir comprovante' : 'Imprimir pr??via'}
                  </Button>
                </div>
              </div>

              {pago ? (
                <div className="mt-6 border-t pt-4">
                  <ComprovanteRecebimento
                    empresaNome={empresaNome}
                    orcamento={detalhe}
                    formaPagamento={ultimaFormaPaga}
                    numeroParcelas={parcelasDoCredito}
                    valorRecebido={ultimaFormaPaga === 'dinheiro' ? recebidoEmDinheiro : null}
                    comprovanteTef={comprovanteTef}
                    pago
                  />
                </div>
              ) : (
                <div className="hidden print:block">
                  <ComprovanteRecebimento
                    empresaNome={empresaNome}
                    orcamento={detalhe}
                    formaPagamento={formaDoComprovante}
                    numeroParcelas={parcelasDoCredito}
                    valorRecebido={formaDoComprovante === 'dinheiro' && Number.isFinite(recebidoEmDinheiro) ? recebidoEmDinheiro : null}
                    pago={false}
                  />
                </div>
              )}
            </>
          )}
        </CardPadrao>
      </div>

      <Modal
        aberto={!!notaEmitida}
        aoFechar={() => setNotaEmitida(null)}
        titulo={notaEmitida ? `Nota fiscal n?? ${notaEmitida.numero} emitida` : 'Nota fiscal'}
        descricao="Entrega no ato: a nota sai no pagamento. Imprima e entregue ao cliente."
        largura="5xl"
        rodape={
          <>
            <Button type="button" variant="outline" onClick={() => window.print()}>
              <Printer className="size-4" />
              Imprimir nota
            </Button>
            <Button type="button" onClick={() => setNotaEmitida(null)}>
              Fechar
            </Button>
          </>
        }
      >
        {notaEmitida && <DetalheNota nota={notaEmitida} />}
      </Modal>
    </div>
  )
}

export default function PaginaReceberPagamento() {
  return (
    <ProtegerRota chaveDaPagina="receber-pagamento">
      <ConteudoDaPagina />
    </ProtegerRota>
  )
}
