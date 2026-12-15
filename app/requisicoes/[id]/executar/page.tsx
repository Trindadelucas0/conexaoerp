'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useRouterComTransicao as useRouter } from '@/components/compartilhado/provedor-transicao-telas'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import {
  BadgePrioridadeRequisicao,
  BadgeStatusRequisicao,
} from '@/components/requisicoes-wms/badges-requisicao'
import { TelaExecucaoRequisicao } from '@/components/requisicoes-wms/tela-execucao-requisicao'
import { ConferenciaQualidadeForm, RegistroQualidade, type DadosQualidade } from '@/components/compartilhado/conferencia-qualidade'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import {
  caminhoExecucaoRequisicao,
  formatarNumeroRequisicao,
  type EtapaConferencia,
  type RequisicaoWms,
} from '@/lib/requisicoes-wms'

export default function PaginaExecutarRequisicao() {
  return (
    <ProtegerRota chaveDaPagina="requisicoes" chavesDaPagina={['guardar-mercadorias']}>
      <ConteudoExecutar />
    </ProtegerRota>
  )
}

function ConteudoExecutar() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { perfil } = useSessaoDoUsuario()
  const [item, setItem] = useState<RequisicaoWms | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro('')
    try {
      const { data } = await clienteHttp.get<{ requisicao: RequisicaoWms }>(`/requisicoes/${id}`)
      setItem(data.requisicao)
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel abrir a execu????o.'))
      setItem(null)
    }
  }, [id])

  useEffect(() => {
    void carregar()
  }, [carregar])

  useEffect(() => {
    if (item?.tipoOperacao === 'separacao') {
      router.replace(caminhoExecucaoRequisicao(item))
    }
  }, [item, router])

  async function conferir(etapa: EtapaConferencia, valor: string) {
    setOcupado('conferir')
    setErro('')
    try {
      const { data } = await clienteHttp.post<{ requisicao: RequisicaoWms }>(
        `/requisicoes/${id}/conferir`,
        { etapa, valor }
      )
      setItem(data.requisicao)
    } catch (e) {
      setErro(extrairMensagemApi(e, 'Confer??ncia recusada.'))
    } finally {
      setOcupado(null)
    }
  }

  async function registrarQualidade(dados: DadosQualidade) {
    try {
      const { data } = await clienteHttp.post<{ requisicao: RequisicaoWms }>(`/requisicoes/${id}/qualidade`, dados)
      setItem(data.requisicao)
    } catch (e) {
      throw new Error(extrairMensagemApi(e, 'N??o foi poss??vel registrar a confer??ncia.'))
    }
  }

  async function acao(nome: 'pausar' | 'retomar' | 'concluir') {
    setOcupado(nome)
    setErro('')
    try {
      const { data } = await clienteHttp.post<{ requisicao: RequisicaoWms }>(
        `/requisicoes/${id}/${nome}`
      )
      setItem(data.requisicao)
      if (nome === 'concluir') {
        // Veio da convoca????o (Minha miss??o): volta para l??, onde a pr??xima tarefa aparece.
        const veioDaMissao = new URLSearchParams(window.location.search).get('voltar') === 'missao'
        router.push(
          veioDaMissao
            ? '/separacao/missao'
            : data.requisicao.tipoOperacao === 'armazenagem'
              ? '/guardar-mercadorias'
              : `/requisicoes/${id}`
        )
      }
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel executar a a????o.'))
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="space-y-4">
      <TituloPagina
        caminho={<Link href={`/requisicoes/${id}`}>Requisi????o</Link>}
        subtitulo={
          item?.tipoOperacao === 'armazenagem'
            ? 'Bipa o produto (EAN-13 ou DUN-14) e o endere??o de destino. Guardar n??o relan??a estoque.'
            : 'Confirme origem, produto, quantidade e destino. Concluir s?? libera com os passos gravados.'
        }
        aoLadoDoTitulo={
          item ? (
            <span className="flex flex-wrap items-center gap-2">
              <BadgePrioridadeRequisicao prioridade={item.prioridade} />
              <BadgeStatusRequisicao status={item.status} />
            </span>
          ) : null
        }
      >
        {item ? `Executar ${formatarNumeroRequisicao(item.numero)}` : 'Executar requisi????o'}
      </TituloPagina>

      {erro && !item ? (
        <div className="space-y-2">
          <p className="text-sm text-destructive">{erro}</p>
        </div>
      ) : null}

      {!item ? (
        !erro ? <p className="text-sm text-muted-foreground">Carregando???</p> : null
      ) : item.tipoOperacao === 'separacao' ? (
        <p className="text-sm text-muted-foreground">Abrindo a separa????o???</p>
      ) : item.status !== 'em_execucao' && item.status !== 'pausada' ? (
        <p className="text-sm text-muted-foreground">
          Esta requisi????o n??o est?? em execu????o.{' '}
          <Link className="underline" href={`/requisicoes/${id}`}>
            Voltar ?? ficha
          </Link>
        </p>
      ) : (
        <>
          {item.devolucaoId && (
            <section className="space-y-2 rounded-lg border-2 border-amber-500/60 bg-card p-4" aria-label="Confer??ncia de qualidade da devolu????o">
              <h2 className="font-semibold">Mercadoria de devolu????o n?? {item.devolucaoNumero}</h2>
              <p className="text-sm text-muted-foreground">
                Antes de concluir, confira a condi????o da mercadoria e tire a foto. {item.bloqueadoParaNome ? `Quem deu a baixa (${item.bloqueadoParaNome}) n??o pode guardar.` : ''}
              </p>
              {item.destinoSugerido === 'avaria' ? (
                <p role="status" className="rounded-md border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-sm font-medium">
                  Mercadoria com problema: o destino ?? a ??rea de avaria ({item.destinoCodigo}). Ela n??o volta ?? venda.
                </p>
              ) : item.destinoSugerido === 'avaria_sem_area' ? (
                <p role="alert" className="rounded-md border border-destructive/60 bg-destructive/10 px-3 py-2 text-sm font-medium">
                  Mercadoria com problema, mas n??o h?? endere??o do tipo Avaria cadastrado. Cadastre em{' '}
                  <Link className="underline" href="/enderecos-wms">
                    Endere??os WMS
                  </Link>{' '}
                  e n??o guarde junto com a mercadoria de venda.
                </p>
              ) : null}
              {item.qualidade ? (
                <RegistroQualidade registro={item.qualidade} />
              ) : (
                <ConferenciaQualidadeForm
                  idBase={`qualidade-req-${item.id}`}
                  descricao={item.produtoNome ?? 'mercadoria'}
                  desabilitado={item.status !== 'em_execucao' || item.responsavelId !== perfil?.usuario.id}
                  aoRegistrar={registrarQualidade}
                />
              )}
            </section>
          )}
          <TelaExecucaoRequisicao
            item={item}
            usuarioId={perfil?.usuario.id ?? ''}
            ocupado={ocupado}
            erro={erro}
            onConferir={conferir}
            onPausar={() => void acao('pausar')}
            onRetomar={() => void acao('retomar')}
            onConcluir={() => void acao('concluir')}
          />
        </>
      )}
    </div>
  )
}
