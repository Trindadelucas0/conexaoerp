'use client'

/**
 * Diferen??as de invent??rio: a contagem j?? mudou o saldo do endere??o; o estoque total do
 * produto s?? muda (perda ou sobra) quando o supervisor aprova aqui.
 */
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { classesCampo } from '@/components/ui/classes-campo'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { formatarQtd } from '@/lib/missoes-separacao'
import type { AjusteInventario } from '@/lib/contratos-interface-wms'

type Pendente = AjusteInventario & { estoque: number; semEndereco: number }
type Dados = { pendentes: Pendente[]; decididos: AjusteInventario[]; podeDecidir: boolean }

const dataHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '???')
const descrever = (a: AjusteInventario) => `${a.diferenca < 0 ? 'Perda' : 'Sobra'} de ${formatarQtd(Math.abs(a.diferenca))} ${a.unidade}`

export function PainelAjustesInventario({ aoMudar }: { aoMudar: () => void }) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [motivos, setMotivos] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState('')

  const carregar = useCallback(async () => {
    try {
      const { data } = await clienteHttp.get<Dados>('/estoque-enderecos/ajustes-inventario')
      setDados(data)
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel carregar as diferen??as de invent??rio.'))
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function decidir(a: Pendente, acao: 'aprovar' | 'dispensar') {
    setSalvando(a.id)
    setErro('')
    setMensagem('')
    try {
      await clienteHttp.post(`/estoque-enderecos/ajustes-inventario/${a.id}/${acao}`, { motivo: motivos[a.id] ?? '' })
      setMensagem(
        acao === 'aprovar'
          ? `Estoque de ${a.produtoNome} ajustado: ${descrever(a).toLowerCase()}.`
          : `Diferen??a de ${a.produtoNome} em ${a.endereco} encerrada sem ajustar o estoque.`
      )
      await carregar()
      aoMudar()
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel gravar a decis??o.'))
    } finally {
      setSalvando('')
    }
  }

  if (!dados && !erro) return null
  if (dados && !dados.pendentes.length && !dados.decididos.length && !erro) return null

  return (
    <section aria-labelledby="titulo-ajustes-inventario" className="space-y-2 rounded-lg border-2 border-border bg-card p-4">
      <h2 id="titulo-ajustes-inventario" className="font-semibold">
        Diferen??as de invent??rio ({dados?.pendentes.length ?? 0} aguardando decis??o)
      </h2>
      <p className="text-sm text-muted-foreground">
        A contagem j?? corrigiu o saldo do endere??o. O estoque total do produto s?? muda quando o supervisor aprova. Se a mercadoria s?? estava sem
        endere??o (ou em outro endere??o), escolha ???N??o ajustar o estoque??? e diga o motivo.
      </p>
      {erro ? (
        <p className="rounded-md border-2 border-destructive bg-destructive/10 p-2 text-sm text-destructive" role="alert">
          {erro}
        </p>
      ) : null}
      {mensagem ? (
        <p className="text-sm text-emerald-700" role="status">
          {mensagem}
        </p>
      ) : null}
      {dados && !dados.podeDecidir && dados.pendentes.length ? (
        <p className="text-sm">Voc?? pode ver as diferen??as, mas s?? o supervisor ou o Administrador decide.</p>
      ) : null}
      {dados?.pendentes.length ? (
        <ul className="space-y-3">
          {dados.pendentes.map((a) => (
            <li key={a.id} className="space-y-2 rounded-md border-2 border-border p-3">
              <p className="font-medium">
                {a.produtoNome}
                <span className="font-normal text-muted-foreground"> ?? SKU {a.sku ?? '???'} ?? endere??o </span>
                <span className="font-mono">{a.endereco}</span>
              </p>
              <p className="text-sm">
                <span className="font-semibold">{descrever(a)}</span> ?? contagem n?? {a.requisicoes.join(', n?? ')} por {a.contadoPor} em {dataHora(a.criadoEm)} ?? estoque
                total hoje {formatarQtd(a.estoque)} {a.unidade} ?? sem endere??o {formatarQtd(a.semEndereco)}
              </p>
              {dados.podeDecidir ? (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[16rem] flex-1 space-y-1">
                    <label htmlFor={`motivo-ajuste-${a.id}`} className="text-sm font-medium">
                      Motivo (obrigat??rio para n??o ajustar)
                    </label>
                    <input
                      id={`motivo-ajuste-${a.id}`}
                      name={`motivo-ajuste-${a.id}`}
                      className={classesCampo}
                      maxLength={300}
                      value={motivos[a.id] ?? ''}
                      onChange={(e) => setMotivos((m) => ({ ...m, [a.id]: e.target.value }))}
                    />
                  </div>
                  <Button type="button" disabled={salvando === a.id} onClick={() => void decidir(a, 'aprovar')} aria-label={`Aprovar o ajuste de estoque de ${a.produtoNome} em ${a.endereco}`}>
                    Aprovar ajuste do estoque
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={salvando === a.id || !(motivos[a.id] ?? '').trim()}
                    onClick={() => void decidir(a, 'dispensar')}
                    aria-label={`N??o ajustar o estoque de ${a.produtoNome} em ${a.endereco}`}
                  >
                    N??o ajustar o estoque
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhuma diferen??a aguardando decis??o.</p>
      )}
      {dados?.decididos.length ? (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">??ltimas decis??es ({dados.decididos.length})</summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {dados.decididos.map((a) => (
              <li key={a.id}>
                {dataHora(a.decididoEm)} ??? {a.produtoNome} em {a.endereco}: {descrever(a).toLowerCase()},{' '}
                {a.status === 'aprovado' ? 'estoque ajustado' : 'estoque n??o ajustado'} por {a.decididoPor}
                {a.motivo ? ` (${a.motivo})` : ''}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  )
}
