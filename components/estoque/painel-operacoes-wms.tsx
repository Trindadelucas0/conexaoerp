'use client'

/**
 * Log??stica ??? Saldo por endere??o ??? painel de opera????es do WMS:
 *  - indicadores (acur??cia do invent??rio, ocupa????o, sem endere??o, guarda, entregas no prazo);
 *  - reposi????o preventiva (cria as reposi????es que faltam);
 *  - invent??rio c??clico por curva ABC (prazos por classe e gera????o das contagens ??s cegas);
 *  - etiquetas com c??digo de barras de endere??os e de produtos.
 */
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { classesCampo } from '@/components/ui/classes-campo'
import { cabeNoCode128 } from '@/lib/codigo-barras'
import { imprimirEtiquetas, type Etiqueta } from '@/lib/imprimir-etiquetas'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { formatarQtd } from '@/lib/missoes-separacao'
import type { IndicadoresWms, LinhaCiclico, ParametrosCiclico } from '@/lib/contratos-interface-wms'
import { clienteHttp } from '@/services/api'
import { cn } from '@/lib/utils'

type Aviso = { tipo: 'ok' | 'erro'; texto: string } | null
type OrdemCriada = { id: string; numero: number; produtoNome: string | null; origemCodigo: string | null; destinoCodigo: string | null }
type ProdutoEtiqueta = { id: string; nome: string; sku: string | null; codigoBarras: string | null; unidade: string }
type Caminho = { parametros: { serpentina: boolean }; total: number; amostra: string[] }

const CAMPOS_CICLICO: { campo: keyof ParametrosCiclico; rotulo: string; ajuda: string }[] = [
  { campo: 'diasA', rotulo: 'Classe A: contar a cada (dias)', ajuda: 'Produtos que mais saem' },
  { campo: 'diasB', rotulo: 'Classe B: contar a cada (dias)', ajuda: 'Giro m??dio' },
  { campo: 'diasC', rotulo: 'Classe C: contar a cada (dias)', ajuda: 'Pouco giro ou sem venda' },
  { campo: 'porVez', rotulo: 'Contagens geradas por vez', ajuda: 'Quantos endere??os entram na fila' },
]

const pct = (v: number | null) => (v == null ? 'sem dados' : `${v.toLocaleString('pt-BR')}%`)
export function PainelOperacoesWms({ podeGravar, aoMudar }: { podeGravar: boolean; aoMudar: () => void }) {
  const [indicadores, setIndicadores] = useState<IndicadoresWms | null>(null)
  const [parametros, setParametros] = useState<Record<keyof ParametrosCiclico, string>>({ diasA: '', diasB: '', diasC: '', porVez: '' })
  const [plano, setPlano] = useState<LinhaCiclico[]>([])
  const [resumo, setResumo] = useState<{ enderecos: number; vencidos: number; emContagem: number } | null>(null)
  const [enderecos, setEnderecos] = useState<string[]>([])
  const [produtos, setProdutos] = useState<ProdutoEtiqueta[]>([])
  const [caminho, setCaminho] = useState<Caminho | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState<Aviso>(null)
  const [avisoEtiqueta, setAvisoEtiqueta] = useState<Aviso>(null)
  const [ocupado, setOcupado] = useState(false)
  const [filtroEndereco, setFiltroEndereco] = useState('')
  const [produtoEtiqueta, setProdutoEtiqueta] = useState('')
  const [copias, setCopias] = useState('1')

  const carregar = useCallback(async () => {
    try {
      const [i, c, e, rota] = await Promise.all([
        clienteHttp.get<{ indicadores: IndicadoresWms }>('/estoque-enderecos/indicadores'),
        clienteHttp.get<{ parametros: ParametrosCiclico; plano: LinhaCiclico[]; resumo: { enderecos: number; vencidos: number; emContagem: number } }>(
          '/estoque-enderecos/inventario-ciclico'
        ),
        clienteHttp.get<{ enderecos: string[]; produtos: ProdutoEtiqueta[] }>('/estoque-enderecos/etiquetas'),
        clienteHttp.get<Caminho>('/estoque-enderecos/caminho'),
      ])
      setCaminho(rota.data)
      setIndicadores(i.data.indicadores)
      const p = c.data.parametros
      setParametros({ diasA: String(p.diasA), diasB: String(p.diasB), diasC: String(p.diasC), porVez: String(p.porVez) })
      setPlano(c.data.plano)
      setResumo(c.data.resumo)
      setEnderecos(e.data.enderecos)
      setProdutos(e.data.produtos)
      setErro('')
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'N??o foi poss??vel carregar o painel do WMS.'))
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function executar(acao: () => Promise<string>) {
    setOcupado(true)
    setAviso(null)
    try {
      const texto = await acao()
      setAviso({ tipo: 'ok', texto })
      await carregar()
      aoMudar()
    } catch (falha) {
      setAviso({ tipo: 'erro', texto: extrairMensagemApi(falha, 'N??o foi poss??vel concluir a a????o.') })
    } finally {
      setOcupado(false)
    }
  }

  const listar = (ordens: OrdemCriada[]) => ordens.map((o) => `n?? ${o.numero}`).join(', ')

  function repor() {
    void executar(async () => {
      const { data } = await clienteHttp.post<{ requisicoes: OrdemCriada[] }>('/estoque-enderecos/repor')
      return data.requisicoes.length
        ? `${data.requisicoes.length} reposi????o(??es) criada(s): ${listar(data.requisicoes)}. Est??o em Log??stica ??? Requisi????es.`
        : 'Nenhuma reposi????o necess??ria: os pickings cobrem o m??nimo e os pedidos da fila.'
    })
  }

  function mudarSerpentina(serpentina: boolean) {
    void executar(async () => {
      await clienteHttp.put('/estoque-enderecos/caminho', { serpentina })
      return serpentina ? 'Caminho em serpentina ligado. Vale para as pr??ximas miss??es e tarefas.' : 'Caminho em serpentina desligado.'
    })
  }

  function salvarParametros(e: FormEvent) {
    e.preventDefault()
    void executar(async () => {
      await clienteHttp.put('/estoque-enderecos/inventario-ciclico', parametros)
      return 'Prazos do invent??rio c??clico salvos.'
    })
  }

  function gerarContagens() {
    void executar(async () => {
      const { data } = await clienteHttp.post<{ requisicoes: OrdemCriada[] }>('/estoque-enderecos/inventario-ciclico', {})
      return data.requisicoes.length
        ? `${data.requisicoes.length} contagem(ns) ??s cegas criada(s): ${listar(data.requisicoes)}. Est??o em Log??stica ??? Requisi????es.`
        : 'Nenhum endere??o com contagem vencida sem ordem aberta.'
    })
  }

  const enderecosFiltrados = useMemo(() => {
    const termo = filtroEndereco.trim().toUpperCase()
    return termo ? enderecos.filter((c) => c.toUpperCase().startsWith(termo)) : enderecos
  }, [enderecos, filtroEndereco])

  function abrirImpressao(etiquetas: Etiqueta[], vazio: string) {
    if (!etiquetas.length) return setAvisoEtiqueta({ tipo: 'erro', texto: vazio })
    const ruins = etiquetas.filter((e) => !cabeNoCode128(e.codigo))
    if (ruins.length) {
      return setAvisoEtiqueta({ tipo: 'erro', texto: `C??digo com acento ou caractere que o leitor n??o l??: ${ruins[0].codigo}. Corrija o cadastro.` })
    }
    setAvisoEtiqueta(
      imprimirEtiquetas(etiquetas)
        ? { tipo: 'ok', texto: `${etiquetas.length} etiqueta(s) enviada(s) para a janela de impress??o.` }
        : { tipo: 'erro', texto: 'O navegador bloqueou a janela de impress??o. Libere pop-ups para este endere??o e tente de novo.' }
    )
  }

  function imprimirEnderecos() {
    abrirImpressao(
      enderecosFiltrados.slice(0, 500).map((codigo) => ({ codigo, titulo: 'ENDERE??O', detalhe: '' })),
      'Nenhum endere??o com esse in??cio. Cadastre em Endere??os WMS.'
    )
  }

  function imprimirProduto() {
    const p = produtos.find((x) => x.id === produtoEtiqueta)
    if (!p) return setAvisoEtiqueta({ tipo: 'erro', texto: 'Escolha o produto.' })
    const codigo = (p.codigoBarras || p.sku || '').trim()
    if (!codigo) return setAvisoEtiqueta({ tipo: 'erro', texto: `${p.nome} n??o tem c??digo de barras nem SKU no cadastro.` })
    const n = Math.round(Number(copias))
    if (!Number.isFinite(n) || n < 1 || n > 200) return setAvisoEtiqueta({ tipo: 'erro', texto: 'Informe de 1 a 200 c??pias.' })
    abrirImpressao(
      Array.from({ length: n }, () => ({ codigo, titulo: p.nome, detalhe: `SKU ${p.sku ?? '???'} ?? ${p.unidade}` })),
      ''
    )
  }

  const cartoes = indicadores
    ? [
        {
          id: 'acuracia',
          rotulo: 'Acur??cia do invent??rio',
          valor: pct(indicadores.acuraciaInventario.percentual),
          detalhe: `${indicadores.acuraciaInventario.certas} de ${indicadores.acuraciaInventario.contagens} contagens bateram (90 dias)`,
        },
        {
          id: 'ocupacao',
          rotulo: 'Ocupa????o dos endere??os',
          valor: pct(indicadores.ocupacao.percentual),
          detalhe: `${indicadores.ocupacao.ocupados} de ${indicadores.ocupacao.enderecosAtivos} endere??os ativos com saldo`,
        },
        {
          id: 'sem-endereco',
          rotulo: 'Mercadoria sem endere??o',
          valor: `${indicadores.semEndereco.produtos} produto(s)`,
          detalhe: `${formatarQtd(indicadores.semEndereco.unidades)} unidade(s) esperando guarda`,
          alerta: indicadores.semEndereco.produtos > 0,
        },
        {
          id: 'guarda',
          rotulo: 'Guarda',
          valor: `${indicadores.guarda.abertas} aberta(s)`,
          detalhe:
            indicadores.guarda.tempoMedioHoras == null
              ? 'Sem guarda conclu??da em 30 dias'
              : `Tempo m??dio ${indicadores.guarda.tempoMedioHoras.toLocaleString('pt-BR')} h (${indicadores.guarda.concluidas30Dias} em 30 dias)`,
        },
        {
          id: 'picking',
          rotulo: 'Pickings abaixo do m??nimo',
          valor: indicadores.pickingsAbaixoDoMinimo == null ? '???' : String(indicadores.pickingsAbaixoDoMinimo),
          detalhe: `${indicadores.reposicoesAbertas} reposi????o(??es) aberta(s)`,
          alerta: (indicadores.pickingsAbaixoDoMinimo ?? 0) > 0,
        },
        {
          id: 'contagens',
          rotulo: 'Contagens vencidas',
          valor: indicadores.contagensVencidas == null ? '???' : String(indicadores.contagensVencidas),
          detalhe: `${indicadores.contagensAbertas} em aberto ?? ${indicadores.enderecosBloqueados} endere??o(s) bloqueado(s)`,
          alerta: (indicadores.contagensVencidas ?? 0) > 0,
        },
        {
          id: 'entregas',
          rotulo: 'Entregas no prazo',
          valor: pct(indicadores.entregasNoPrazo.percentual),
          detalhe: `${indicadores.entregasNoPrazo.noPrazo} de ${indicadores.entregasNoPrazo.entregas} entregas agendadas (30 dias)`,
        },
        {
          id: 'curva',
          rotulo: 'Endere??os por curva ABC',
          valor: `A ${indicadores.enderecosPorClasse.A ?? '???'} ?? B ${indicadores.enderecosPorClasse.B ?? '???'} ?? C ${indicadores.enderecosPorClasse.C ?? '???'}`,
          detalhe: 'Pelo valor que saiu nos ??ltimos 90 dias',
        },
      ]
    : []

  return (
    <div className="space-y-4">
      {erro ? (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      ) : null}

      <section aria-labelledby="titulo-indicadores-wms" className="space-y-2">
        <h2 id="titulo-indicadores-wms" className="font-semibold">
          Indicadores do dep??sito
        </h2>
        {!indicadores && !erro ? <p className="text-sm text-muted-foreground">Carregando???</p> : null}
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {cartoes.map((c) => (
            <div key={c.id} id={`indicador-wms-${c.id}`} className="rounded-lg border-2 border-border bg-card p-3">
              <dt className="text-sm text-muted-foreground">{c.rotulo}</dt>
              <dd className={cn('text-lg font-bold', c.alerta && 'text-amber-700')}>
                {c.valor}
                {c.alerta ? <span className="ml-1 text-xs font-semibold">(aten????o)</span> : null}
              </dd>
              <dd className="text-xs text-muted-foreground">{c.detalhe}</dd>
            </div>
          ))}
        </dl>
      </section>

      {aviso ? (
        <p role={aviso.tipo === 'erro' ? 'alert' : 'status'} className={cn('text-sm', aviso.tipo === 'erro' ? 'text-destructive' : 'text-emerald-700')}>
          {aviso.texto}
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-labelledby="titulo-reposicao" className="space-y-2 rounded-lg border-2 border-border bg-card p-4">
          <h2 id="titulo-reposicao" className="font-semibold">
            Reposi????o do picking
          </h2>
          <p className="text-sm text-muted-foreground">
            O sistema j?? cria a reposi????o quando um pedido entra na fila e vai deixar o picking abaixo do m??nimo. Este bot??o confere
            todos os pickings de uma vez.
          </p>
          <Button type="button" variant="outline" disabled={ocupado || !podeGravar} onClick={repor}>
            Criar reposi????es que faltam
          </Button>
        </section>

        <section aria-labelledby="titulo-etiquetas" className="space-y-3 rounded-lg border-2 border-border bg-card p-4">
          <h2 id="titulo-etiquetas" className="font-semibold">
            Etiquetas com c??digo de barras
          </h2>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label htmlFor="etiqueta-filtro-endereco" className="text-sm font-medium">
                Endere??os que come??am com
              </label>
              <input
                id="etiqueta-filtro-endereco"
                name="etiqueta-filtro-endereco"
                className={classesCampo}
                placeholder="Ex.: A-01 (vazio = todos)"
                value={filtroEndereco}
                onChange={(e) => setFiltroEndereco(e.target.value)}
              />
            </div>
            <Button type="button" variant="outline" onClick={imprimirEnderecos}>
              Imprimir {Math.min(enderecosFiltrados.length, 500)} etiqueta(s) de endere??o
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <label htmlFor="etiqueta-produto" className="text-sm font-medium">
                Produto
              </label>
              <select id="etiqueta-produto" name="etiqueta-produto" className={classesCampo} value={produtoEtiqueta} onChange={(e) => setProdutoEtiqueta(e.target.value)}>
                <option value="">Escolha???</option>
                {produtos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                    {p.sku ? ` (${p.sku})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-24 space-y-1">
              <label htmlFor="etiqueta-copias" className="text-sm font-medium">
                C??pias
              </label>
              <input id="etiqueta-copias" name="etiqueta-copias" inputMode="numeric" className={classesCampo} value={copias} onChange={(e) => setCopias(e.target.value)} />
            </div>
            <Button type="button" variant="outline" onClick={imprimirProduto}>
              Imprimir etiqueta do produto
            </Button>
          </div>
          {avisoEtiqueta ? (
            <p
              role={avisoEtiqueta.tipo === 'erro' ? 'alert' : 'status'}
              className={cn('text-sm', avisoEtiqueta.tipo === 'erro' ? 'text-destructive' : 'text-emerald-700')}
            >
              {avisoEtiqueta.texto}
            </p>
          ) : null}
        </section>
      </div>

      <section aria-labelledby="titulo-caminho" className="space-y-2 rounded-lg border-2 border-border bg-card p-4">
        <h2 id="titulo-caminho" className="font-semibold">
          Caminho da separa????o
        </h2>
        <p className="text-sm text-muted-foreground">
          A miss??o de separa????o segue a ordem dos endere??os em Cadastro de endere??os (arraste as ruas e os pr??dios para a ordem em
          que a pessoa anda). Em serpentina, as ruas alternam o sentido: sobe uma, desce a outra, sem voltar vazio.
        </p>
        <div className="flex items-center gap-2">
          <input
            id="caminho-serpentina"
            name="caminho-serpentina"
            type="checkbox"
            className="size-5"
            checked={caminho?.parametros.serpentina ?? false}
            disabled={ocupado || !podeGravar || !caminho}
            onChange={(e) => mudarSerpentina(e.target.checked)}
          />
          <label htmlFor="caminho-serpentina" className="text-sm font-medium">
            Caminho em serpentina: {caminho?.parametros.serpentina ? 'ligado' : 'desligado'}
          </label>
        </div>
        {caminho?.amostra.length ? (
          <p id="caminho-amostra" className="text-sm">
            Ordem atual ({caminho.total} endere??os): <span className="font-mono">{caminho.amostra.slice(0, 24).join(' ??? ')}</span>
            {caminho.total > 24 ? ' ??? ???' : ''}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum endere??o cadastrado ainda.</p>
        )}
      </section>

      <section aria-labelledby="titulo-ciclico" className="space-y-3 rounded-lg border-2 border-border bg-card p-4">
        <div>
          <h2 id="titulo-ciclico" className="font-semibold">
            Invent??rio c??clico (curva ABC)
          </h2>
          <p className="text-sm text-muted-foreground">
            Cada endere??o ?? contado de tempos em tempos, conforme o giro do produto. A contagem ?? ??s cegas: quem conta n??o v?? o
            saldo do sistema.
            {resumo ? ` ${resumo.enderecos} endere??o(s) com saldo ?? ${resumo.vencidos} vencido(s) ?? ${resumo.emContagem} em contagem.` : ''}
          </p>
        </div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end" onSubmit={salvarParametros}>
          {CAMPOS_CICLICO.map(({ campo, rotulo, ajuda }) => (
            <div key={campo} className="space-y-1">
              <label htmlFor={`ciclico-${campo}`} className="text-sm font-medium">
                {rotulo}
              </label>
              <input
                id={`ciclico-${campo}`}
                name={`ciclico-${campo}`}
                inputMode="numeric"
                className={classesCampo}
                value={parametros[campo]}
                disabled={!podeGravar}
                aria-describedby={`ciclico-${campo}-ajuda`}
                onChange={(e) => setParametros((p) => ({ ...p, [campo]: e.target.value }))}
              />
              <p id={`ciclico-${campo}-ajuda`} className="text-xs text-muted-foreground">
                {ajuda}
              </p>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="outline" disabled={ocupado || !podeGravar}>
              Salvar prazos
            </Button>
            <Button type="button" disabled={ocupado || !podeGravar} onClick={gerarContagens}>
              Gerar contagens dos endere??os vencidos
            </Button>
          </div>
        </form>
        {plano.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <caption className="sr-only">Endere??os na ordem de contagem</caption>
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="px-2 py-1">Endere??o</th>
                  <th className="px-2 py-1">Produto</th>
                  <th className="px-2 py-1">Classe</th>
                  <th className="px-2 py-1">??ltima contagem</th>
                  <th className="px-2 py-1">Situa????o</th>
                </tr>
              </thead>
              <tbody>
                {plano.slice(0, 15).map((l) => (
                  <tr key={`${l.produtoId}-${l.endereco}`} className="border-b border-border last:border-0">
                    <td className="px-2 py-1 font-mono">{l.endereco}</td>
                    <td className="px-2 py-1">{l.produtoNome}</td>
                    <td className="px-2 py-1">
                      {l.classe} (a cada {l.intervaloDias} dias)
                    </td>
                    <td className="px-2 py-1">{l.diasSemContar == null ? 'Nunca contado' : `H?? ${l.diasSemContar} dia(s)`}</td>
                    <td className="px-2 py-1">
                      {l.contagemAberta ? (
                        'Contagem aberta'
                      ) : l.bloqueado ? (
                        <span className="font-semibold text-destructive">Bloqueado at?? contagem</span>
                      ) : l.vencido ? (
                        <span className="font-semibold text-amber-700">Vencida</span>
                      ) : (
                        'Em dia'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {plano.length > 15 ? <p className="mt-1 text-xs text-muted-foreground">Mostrando os 15 mais atrasados de {plano.length}.</p> : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum endere??o com saldo lan??ado ainda.</p>
        )}
      </section>
    </div>
  )
}
