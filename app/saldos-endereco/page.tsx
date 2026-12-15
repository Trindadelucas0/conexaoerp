'use client'

/**
 * Log??stica ??? Saldo por endere??o ??? quanto de cada produto est?? em cada endere??o (picking e
 * pulm??o), o que j?? est?? prometido a separa????es, o que est?? na expedi????o e o que ainda n??o
 * tem endere??o. O ajuste lan??a a contagem de um endere??o (invent??rio ou guarda inicial).
 */
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { AbasEnderecos } from '@/components/estoque/abas-enderecos'
import { PainelOperacoesWms } from '@/components/estoque/painel-operacoes-wms'
import { PainelAjustesInventario } from '@/components/estoque/painel-ajustes-inventario'
import { Button } from '@/components/ui/button'
import { classesCampo } from '@/components/ui/classes-campo'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { formatarQtd } from '@/lib/missoes-separacao'
import type { LinhaSaldoProduto } from '@/lib/contratos-interface-wms'
import { cn } from '@/lib/utils'

type Movimento = {
  id: string
  produtoId: string
  produtoNome?: string
  endereco: string
  delta: number
  saldo: number
  motivo: string
  usuarioNome: string
  em: string
}

type SaldoApi = {
  id: string; nomeVenda: string; sku: string | null; unidade: string; fisico: number
  reservado: number; enderecado: number; semEndereco: number
  enderecosEstoque: { endereco: string }[]
  posicoes: { id: string; lote: string; quantidade: string; endereco: {
    codigoCompleto: string; area: string; tipoEndereco: string; status: string; ativo: boolean
  } }[]
}
type MovimentoApi = {
  id: string; anterior: string; quantidade: string; motivo: string; createdAt: string
  produto: string; endereco: string; operador: string
}

function saldoParaTela(l: SaldoApi): LinhaSaldoProduto {
  return {
    produtoId: l.id, produtoNome: l.nomeVenda, sku: l.sku, unidade: l.unidade,
    estoque: l.fisico, controlaEndereco: l.posicoes.length > 0,
    enderecado: l.enderecado, emExpedicao: l.reservado, semEndereco: l.semEndereco,
    enderecos: l.posicoes.map((p) => ({
      endereco: p.endereco.codigoCompleto, area: p.endereco.area || null,
      bloqueadoAteContagem: !p.endereco.ativo || p.endereco.status !== 'ativo',
      tipo: p.endereco.tipoEndereco === 'PP' ? 'picking' : 'pulmao',
      minimo: 0, capacidade: 0,
      noCadastro: l.enderecosEstoque.some((e) => e.endereco === p.endereco.codigoCompleto),
      quantidade: Number(p.quantidade), reservado: 0,
    })),
  }
}

const ROTULO_TIPO: Record<string, string> = { picking: 'Picking', pulmao: 'Pulm??o' }
const ROTULO_AREA: Record<string, string> = { recebimento: 'recebimento', expedicao: 'expedi????o', avaria: 'avaria (n??o vende)', quarentena: 'quarentena (n??o vende)' }

function dataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function ConteudoSaldos() {
  const [busca, setBusca] = useState('')
  const [termo, setTermo] = useState('')
  const [linhas, setLinhas] = useState<LinhaSaldoProduto[] | null>(null)
  const [movimentos, setMovimentos] = useState<Movimento[]>([])
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [produtoId, setProdutoId] = useState('')
  const [loteAjuste, setLoteAjuste] = useState('')
  const [saldosApi, setSaldosApi] = useState<SaldoApi[]>([])
  const [endereco, setEndereco] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [guardando, setGuardando] = useState('')
  const [avisoGuarda, setAvisoGuarda] = useState<{ produtoId: string; tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [versaoPainel, setVersaoPainel] = useState(0)

  const carregar = useCallback(async () => {
    try {
      const [s, m] = await Promise.all([
        clienteHttp.get<{ linhas: SaldoApi[] }>('/estoque-enderecos', { params: { q: termo || undefined } }),
        clienteHttp.get<{ movimentos: MovimentoApi[] }>('/estoque-enderecos/movimentos'),
      ])
      setSaldosApi(s.data.linhas)
      setLinhas(s.data.linhas.map(saldoParaTela))
      setMovimentos(m.data.movimentos.map((registro) => ({
        id: registro.id, produtoId: '', produtoNome: registro.produto, endereco: registro.endereco,
        delta: Number(registro.quantidade) - Number(registro.anterior),
        saldo: Number(registro.quantidade), motivo: registro.motivo,
        usuarioNome: registro.operador, em: registro.createdAt,
      })))
      setErro('')
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel carregar os saldos por endere??o.'))
    }
  }, [termo])

  useEffect(() => {
    void carregar()
  }, [carregar])

  function preparar(l: LinhaSaldoProduto, codigo: string, atual: number) {
    setProdutoId(l.produtoId)
    setEndereco(codigo)
    setQuantidade(String(atual).replace('.', ','))
    const posicoes = saldosApi.find((s) => s.id === l.produtoId)?.posicoes.filter((p) => p.endereco.codigoCompleto === codigo) ?? []
    setLoteAjuste(posicoes.length === 1 ? posicoes[0]!.lote : '')
    setAviso(null)
    document.getElementById('ajuste-quantidade')?.focus()
  }

  async function ajustar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setAviso(null)
    try {
      const posicoes = saldosApi.find((s) => s.id === produtoId)?.posicoes.filter((p) => p.endereco.codigoCompleto.toUpperCase() === endereco.trim().toUpperCase()) ?? []
      if (posicoes.length > 1) throw new Error('H?? v??rios lotes neste endere??o. Fa??a o ajuste na opera????o de estoque por lote.')
      const posicao = posicoes[0]
      await clienteHttp.post('/estoque-enderecos/ajuste', {
        produtoId, endereco, lote: posicao?.lote ?? loteAjuste,
        quantidade, saldoEsperado: posicao?.quantidade ?? '0', operacaoId: crypto.randomUUID(), motivo,
      })
      setAviso({ tipo: 'ok', texto: `Saldo de ${endereco.toUpperCase()} ajustado para ${quantidade}.` })
      setQuantidade('')
      setMotivo('')
      await carregar()
    } catch (falha) {
      setAviso({ tipo: 'erro', texto: extrairMensagemApi(falha, 'N??o foi poss??vel ajustar o saldo.') })
    } finally {
      setSalvando(false)
    }
  }

  async function gerarGuarda(l: LinhaSaldoProduto) {
    setGuardando(l.produtoId)
    setAvisoGuarda(null)
    try {
      const { data } = await clienteHttp.post<{ requisicoes: { numero: number; destinoCodigo: string | null; quantidade: number | null }[] }>(
        '/estoque-enderecos/guardar',
        { produtoId: l.produtoId }
      )
      const ordens = data.requisicoes
        .map((r) => `n?? ${r.numero}: ${formatarQtd(Number(r.quantidade ?? 0))} para ${r.destinoCodigo ?? 'endere??o a definir'}`)
        .join('; ')
      setAvisoGuarda({ produtoId: l.produtoId, tipo: 'ok', texto: `Guarda criada (${ordens}). Est?? em Log??stica ??? Requisi????es.` })
      await carregar()
      setVersaoPainel((v) => v + 1)
    } catch (falha) {
      setAvisoGuarda({ produtoId: l.produtoId, tipo: 'erro', texto: extrairMensagemApi(falha, 'N??o foi poss??vel gerar a guarda.') })
    } finally {
      setGuardando('')
    }
  }

  const nomeProduto = (id: string) => linhas?.find((l) => l.produtoId === id)?.produtoNome ?? id

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <div>
        <h1 className="text-lg font-bold">Saldo por endere??o</h1>
        <p className="text-sm text-muted-foreground">
          A separa????o tira primeiro do picking e depois do pulm??o. Quando o picking fica abaixo do m??nimo, o sistema cria uma
          reposi????o. O estoque total (f??sico) s?? baixa na expedi????o.
        </p>
      </div>

      <AbasEnderecos atual="saldos" />

      <PainelOperacoesWms key={versaoPainel} podeGravar aoMudar={() => void carregar()} />

      <PainelAjustesInventario aoMudar={() => void carregar()} />

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setTermo(busca.trim())
        }}
      >
        <div className="space-y-1">
          <label htmlFor="busca-saldos" className="text-sm font-medium">
            Buscar produto, SKU ou endere??o
          </label>
          <input id="busca-saldos" name="busca-saldos" className={classesCampo} value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>

      {erro ? (
        <p className="text-sm text-destructive" role="alert">
          {erro}
        </p>
      ) : null}

      <section aria-labelledby="titulo-ajuste" className="space-y-2 rounded-lg border-2 border-border bg-card p-4">
        <h2 id="titulo-ajuste" className="font-semibold">
          Ajustar saldo de um endere??o
        </h2>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end" onSubmit={(e) => void ajustar(e)}>
          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="ajuste-produto" className="text-sm font-medium">
              Produto
            </label>
            <select id="ajuste-produto" name="ajuste-produto" className={classesCampo} value={produtoId} onChange={(e) => setProdutoId(e.target.value)}>
              <option value="">Escolha???</option>
              {(linhas ?? []).map((l) => (
                <option key={l.produtoId} value={l.produtoId}>
                  {l.produtoNome}
                  {l.sku ? ` (${l.sku})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="ajuste-endereco" className="text-sm font-medium">
              Endere??o
            </label>
            <input id="ajuste-endereco" name="ajuste-endereco" className={classesCampo} value={endereco} onChange={(e) => setEndereco(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="ajuste-quantidade" className="text-sm font-medium">
              Quantidade contada
            </label>
            <input
              id="ajuste-quantidade"
              name="ajuste-quantidade"
              inputMode="decimal"
              className={classesCampo}
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ajuste-motivo" className="text-sm font-medium">
              Motivo
            </label>
            <input
              id="ajuste-motivo"
              name="ajuste-motivo"
              className={classesCampo}
              placeholder="Ex.: invent??rio"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <Button type="submit" disabled={salvando || !produtoId || !endereco.trim() || !quantidade.trim() || !motivo.trim()}>
              Gravar saldo do endere??o
            </Button>
          </div>
        </form>
        {aviso ? (
          <p role={aviso.tipo === 'erro' ? 'alert' : 'status'} className={cn('text-sm', aviso.tipo === 'erro' ? 'text-destructive' : 'text-emerald-700')}>
            {aviso.texto}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="titulo-saldos" className="space-y-2">
        <h2 id="titulo-saldos" className="font-semibold">
          Produtos ({linhas?.length ?? 0})
        </h2>
        {linhas == null && !erro ? <p className="text-sm text-muted-foreground">Carregando???</p> : null}
        {linhas?.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum produto encontrado.</p> : null}
        <ul className="space-y-3">
          {(linhas ?? []).map((l) => (
            <li key={l.produtoId} className="rounded-lg border-2 border-border bg-card p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {l.produtoNome}
                  <span className="text-sm font-normal text-muted-foreground"> ?? SKU {l.sku ?? '???'}</span>
                </p>
                <p className="text-sm">
                  F??sico {formatarQtd(l.estoque)} {l.unidade} ?? em endere??os {formatarQtd(l.enderecado)} ?? na expedi????o{' '}
                  {formatarQtd(l.emExpedicao)} ??{' '}
                  <span className={cn(l.controlaEndereco && Math.abs(l.semEndereco) > 1e-9 && 'font-semibold text-amber-700')}>
                    sem endere??o {formatarQtd(l.semEndereco)}
                  </span>
                </p>
              </div>
              {l.semEndereco > 1e-9 ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" disabled={guardando === l.produtoId} onClick={() => void gerarGuarda(l)}>
                    Gerar guarda de {l.produtoNome}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    O sistema escolhe o endere??o: picking com espa??o, depois pulm??o, depois endere??o livre.
                  </span>
                </div>
              ) : null}
              {avisoGuarda && avisoGuarda.produtoId === l.produtoId ? (
                <p
                  role={avisoGuarda.tipo === 'erro' ? 'alert' : 'status'}
                  className={cn('mt-1 text-sm', avisoGuarda.tipo === 'erro' ? 'text-destructive' : 'text-emerald-700')}
                >
                  {avisoGuarda.texto}
                </p>
              ) : null}
              {!l.controlaEndereco ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Sem controle por endere??o ainda: a separa????o usa o primeiro endere??o do cadastro. Grave o saldo de um endere??o para
                  come??ar a controlar.
                </p>
              ) : null}
              {l.enderecos.length ? (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[40rem] text-sm">
                    <caption className="sr-only">Endere??os de {l.produtoNome}</caption>
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="px-2 py-1">Endere??o</th>
                        <th className="px-2 py-1">Tipo</th>
                        <th className="px-2 py-1 text-right">Saldo</th>
                        <th className="px-2 py-1 text-right">Prometido a separa????es</th>
                        <th className="px-2 py-1 text-right">M??nimo / capacidade</th>
                        <th className="px-2 py-1">Situa????o</th>
                        <th className="px-2 py-1">A????o</th>
                      </tr>
                    </thead>
                    <tbody>
                      {l.enderecos.map((e) => {
                        const abaixo = e.tipo === 'picking' && e.minimo > 0 && e.quantidade < e.minimo
                        return (
                          <tr key={e.endereco} className="border-b border-border last:border-0">
                            <td className="px-2 py-1 font-mono">{e.endereco}</td>
                            <td className="px-2 py-1">
                              {e.area ? `??rea de ${ROTULO_AREA[e.area] ?? e.area}` : e.tipo ? ROTULO_TIPO[e.tipo] : 'Fora do cadastro'}
                            </td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatarQtd(e.quantidade)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatarQtd(e.reservado)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">
                              {e.minimo ? formatarQtd(e.minimo) : '???'} / {e.capacidade ? formatarQtd(e.capacidade) : '???'}
                            </td>
                            <td className="px-2 py-1">
                              {e.bloqueadoAteContagem ? (
                                <span className="font-semibold text-destructive">Bloqueado at?? contagem</span>
                              ) : abaixo ? (
                                <span className="font-semibold text-amber-700">Abaixo do m??nimo</span>
                              ) : (
                                'OK'
                              )}
                            </td>
                            <td className="px-2 py-1">
                              <Button type="button" size="sm" variant="outline" onClick={() => preparar(l, e.endereco, e.quantidade)}>
                                Ajustar {e.endereco}
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">Nenhum endere??o no cadastro do produto.</p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-movimentos" className="space-y-2">
        <h2 id="titulo-movimentos" className="font-semibold">
          ??ltimas movimenta????es
        </h2>
        {movimentos.length ? (
          <div className="overflow-x-auto rounded-lg border-2 border-border bg-card">
            <table className="w-full min-w-[48rem] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="px-3 py-2">Quando</th>
                  <th className="px-3 py-2">Produto</th>
                  <th className="px-3 py-2">Endere??o</th>
                  <th className="px-3 py-2 text-right">Movimento</th>
                  <th className="px-3 py-2 text-right">Saldo depois</th>
                  <th className="px-3 py-2">Motivo</th>
                  <th className="px-3 py-2">Quem</th>
                </tr>
              </thead>
              <tbody>
                {movimentos.slice(0, 50).map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">{dataHora(m.em)}</td>
                    <td className="px-3 py-2">{m.produtoNome ?? nomeProduto(m.produtoId)}</td>
                    <td className="px-3 py-2 font-mono">{m.endereco}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {m.delta > 0 ? '+' : ''}
                      {formatarQtd(m.delta)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatarQtd(m.saldo)}</td>
                    <td className="px-3 py-2">{m.motivo}</td>
                    <td className="px-3 py-2">{m.usuarioNome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma movimenta????o ainda.</p>
        )}
      </section>
    </div>
  )
}

export default function PaginaSaldosEndereco() {
  return (
    <ProtegerRota chaveDaPagina="saldos-endereco">
      <ConteudoSaldos />
    </ProtegerRota>
  )
}
