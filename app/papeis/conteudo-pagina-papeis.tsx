'use client'

/**
 * Tela de gest??o de pap??is ??? criar, excluir e editar permiss??es.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Trash2, Loader2 } from 'lucide-react'
import { clienteHttp } from '@/services/api'
import {
  GradePermissoes,
  type Permissao,
} from '@/components/compartilhado/grade-permissoes'
import {
  ArvoreTelasPapel,
  selecaoFromPapel,
  selecaoParaPayload,
  type GrupoTelasCatalogo,
  type SelecaoTelasPapel,
} from '@/components/compartilhado/arvore-telas-papel'
import { ConfirmacaoComSenha } from '@/components/compartilhado/confirmacao-com-senha'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Papel = {
  id: string
  name: string
  description?: string
  permissions: { permission: Permissao }[]
  paginas?: { pageKey: string }[]
  abas?: { pageKey: string; tabKey: string }[]
}

const PAPEL_PROTEGIDO = 'admin'

export function ConteudoDaPaginaDePapeis() {
  const { estaAutenticado, carregando: carregandoSessao, perfil } =
    useSessaoDoUsuario()
  const [listaDePapeis, setListaDePapeis] = useState<Papel[]>([])
  const [listaDePermissoes, setListaDePermissoes] = useState<Permissao[]>([])
  const [catalogoTelas, setCatalogoTelas] = useState<GrupoTelasCatalogo[]>([])
  const [selecaoTelas, setSelecaoTelas] = useState<SelecaoTelasPapel>({})
  const [salvandoTelas, setSalvandoTelas] = useState(false)
  const [carregandoLista, setCarregandoLista] = useState(true)
  const [papelSelecionado, setPapelSelecionado] = useState<Papel | null>(null)
  const [idsDasPermissoes, setIdsDasPermissoes] = useState<string[]>([])
  const [mensagem, setMensagem] = useState('')

  // Criar papel
  const [criandoPapel, setCriandoPapel] = useState(false)
  const [nomeDoPapel, setNomeDoPapel] = useState('')
  const [descricaoDoPapel, setDescricaoDoPapel] = useState('')
  const [salvandoPapel, setSalvandoPapel] = useState(false)

  // Excluir papel
  const [papelParaExcluir, setPapelParaExcluir] = useState<Papel | null>(null)

  useEffect(() => {
    if (carregandoSessao || !estaAutenticado || !perfil?.ehAdmin) return
    carregarDados()
  }, [carregandoSessao, estaAutenticado, perfil])

  async function carregarDados() {
    setCarregandoLista(true)
    try {
      const [respostaPapeis, respostaPermissoes, respostaCatalogo] = await Promise.all([
        clienteHttp.get('/roles'),
        clienteHttp.get('/permissions'),
        clienteHttp.get('/roles/catalogo-telas'),
      ])
      setListaDePapeis(respostaPapeis.data.papeis)
      setListaDePermissoes(respostaPermissoes.data.permissoes)
      setCatalogoTelas(respostaCatalogo.data.grupos ?? [])
    } catch {
      setMensagem('Erro ao carregar dados.')
    } finally {
      setCarregandoLista(false)
    }
  }

  function selecionarPapel(papel: Papel) {
    setPapelSelecionado(papel)
    setIdsDasPermissoes(papel.permissions.map((item) => item.permission.id))
    setSelecaoTelas(selecaoFromPapel(papel))
    setMensagem('')
  }

  async function salvarTelas() {
    if (!papelSelecionado) return
    setSalvandoTelas(true)
    setMensagem('')
    try {
      await clienteHttp.put(`/roles/${papelSelecionado.id}/telas`, {
        telas: selecaoParaPayload(selecaoTelas),
      })
      setMensagem('Telas e abas salvas com sucesso!')
      await carregarDados()
      const atualizado = (await clienteHttp.get(`/roles/${papelSelecionado.id}`)).data
        .papel as Papel
      setPapelSelecionado(atualizado)
      setSelecaoTelas(selecaoFromPapel(atualizado))
    } catch (erro: unknown) {
      const msg =
        (erro as { response?: { data?: { mensagem?: string } } })?.response?.data
          ?.mensagem || 'Erro ao salvar telas'
      setMensagem(msg)
    } finally {
      setSalvandoTelas(false)
    }
  }

  async function salvarPermissoes() {
    if (!papelSelecionado) return

    setMensagem('')

    try {
      await clienteHttp.put(`/roles/${papelSelecionado.id}/permissoes`, {
        idsDasPermissoes,
      })
      setMensagem('Permiss??es salvas com sucesso!')
      await carregarDados()
      const atualizado = (await clienteHttp.get(`/roles/${papelSelecionado.id}`)).data.papel
      setPapelSelecionado(atualizado)
      setIdsDasPermissoes(
        atualizado.permissions.map((item: { permission: Permissao }) => item.permission.id)
      )
    } catch (erro: unknown) {
      const msg =
        (erro as { response?: { data?: { mensagem?: string } } })?.response?.data
          ?.mensagem || 'Erro ao salvar'
      setMensagem(msg)
    }
  }

  async function criarPapel() {
    if (!nomeDoPapel) return

    setSalvandoPapel(true)
    setMensagem('')

    try {
      await clienteHttp.post('/roles', {
        nome: nomeDoPapel,
        descricao: descricaoDoPapel || undefined,
      })
      setMensagem(`Papel "${nomeDoPapel}" criado com sucesso!`)
      setNomeDoPapel('')
      setDescricaoDoPapel('')
      setCriandoPapel(false)
      await carregarDados()
    } catch (erro: unknown) {
      const msg =
        (erro as { response?: { data?: { mensagem?: string } } })?.response?.data
          ?.mensagem || 'Erro ao criar papel'
      setMensagem(msg)
    } finally {
      setSalvandoPapel(false)
    }
  }

  async function confirmarExclusaoDePapel() {
    if (!papelParaExcluir) return

    try {
      await clienteHttp.delete(`/roles/${papelParaExcluir.id}`)
      setMensagem(`Papel "${papelParaExcluir.name}" exclu??do.`)
      if (papelSelecionado?.id === papelParaExcluir.id) {
        setPapelSelecionado(null)
      }
      setPapelParaExcluir(null)
      await carregarDados()
    } catch (erro: unknown) {
      const msg =
        (erro as { response?: { data?: { mensagem?: string } } })?.response?.data
          ?.mensagem || 'Erro ao excluir papel'
      setMensagem(msg)
    }
  }

  const ehAdmin = papelSelecionado?.name === PAPEL_PROTEGIDO

  return (
    <div className="min-w-0 space-y-6">
      <p>
        <Link
          href="/configuracoes?aba=geral&secao=usuarios"
          className="text-sm text-muted-foreground hover:text-primary"
        >
          ??? Voltar para usu??rios
        </Link>
      </p>

      {mensagem && (
        <p
          className={cn(
            'rounded-md px-3 py-2 text-sm',
            mensagem.includes('sucesso') || mensagem.includes('exclu??do')
              ? 'bg-primary/10 text-primary'
              : 'bg-destructive/10 text-destructive'
          )}
        >
          {mensagem}
        </p>
      )}

      {/* Modal de confirma????o para excluir papel */}
      {papelParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-semibold">Excluir papel</h3>
            <ConfirmacaoComSenha
              mensagem={`Confirme sua senha para excluir o papel "${papelParaExcluir.name}". Usu??rios com este papel perder??o as permiss??es associadas.`}
              onConfirmar={confirmarExclusaoDePapel}
              onCancelar={() => setPapelParaExcluir(null)}
            />
          </div>
        </div>
      )}

      <CardPadrao
        titulo="Pap??is"
        descricao="Selecione um papel para editar permiss??es"
      >
        <div className="mb-4 flex flex-wrap gap-2">
          {carregandoLista && (
            <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              Carregando pap??is...
            </div>
          )}
          {!carregandoLista &&
            listaDePapeis.map((papel) => (
              <div key={papel.id} className="flex items-center gap-1">
                <Button
                  type="button"
                  variant={papelSelecionado?.id === papel.id ? 'default' : 'outline'}
                  onClick={() => selecionarPapel(papel)}
                >
                  {papel.name}
                </Button>
                {papel.name !== PAPEL_PROTEGIDO && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                    title={`Excluir papel ${papel.name}`}
                    onClick={() => {
                      setPapelParaExcluir(papel)
                      setMensagem('')
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            ))}

          {!carregandoLista && (
            <Button
              type="button"
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                setCriandoPapel((v) => !v)
                setNomeDoPapel('')
                setDescricaoDoPapel('')
              }}
            >
              <Plus className="size-4" />
              Novo papel
            </Button>
          )}
        </div>

        {/* Formul??rio de cria????o */}
        {criandoPapel && (
          <div className="mt-4 rounded-md border border-border p-4 space-y-3">
            <p className="text-sm font-medium">Criar novo papel</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <InputPadrao
                rotulo="Nome (sem espa??os, ex: vendedor)"
                value={nomeDoPapel}
                onChange={(e) => setNomeDoPapel(e.target.value.toLowerCase().replace(/\s/g, '_'))}
                placeholder="Ex: vendedor"
              />
              <InputPadrao
                rotulo="Descri????o (opcional)"
                value={descricaoDoPapel}
                onChange={(e) => setDescricaoDoPapel(e.target.value)}
                placeholder="Descri????o do papel"
              />
            </div>
            <div className="flex gap-2">
              <BotaoPrimario
                type="button"
                onClick={criarPapel}
                disabled={!nomeDoPapel || salvandoPapel}
              >
                {salvandoPapel ? 'Criando...' : 'Criar papel'}
              </BotaoPrimario>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCriandoPapel(false)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </CardPadrao>

      {papelSelecionado && (
        <CardPadrao titulo={`Permiss??es do papel: ${papelSelecionado.name}`}>
          {ehAdmin ? (
            <p className="text-sm text-muted-foreground">
              O papel admin tem acesso total ao sistema e n??o pode ser editado.
            </p>
          ) : (
            <div className="space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-medium">Telas e abas</p>
                <p className="text-xs text-muted-foreground">
                  Marque as telas do menu e, quando existirem, as abas que este papel
                  pode abrir. Sem marca????o, o usu??rio n??o v?? a tela.
                </p>
                {catalogoTelas.length > 0 ? (
                  <ArvoreTelasPapel
                    grupos={catalogoTelas}
                    selecao={selecaoTelas}
                    aoAlterar={setSelecaoTelas}
                  />
                ) : null}
                <BotaoPrimario
                  type="button"
                  onClick={salvarTelas}
                  disabled={salvandoTelas}
                >
                  {salvandoTelas ? 'Salvando...' : 'Salvar telas e abas'}
                </BotaoPrimario>
              </div>
              <GradePermissoes
                listaDePermissoes={listaDePermissoes}
                idsSelecionados={idsDasPermissoes}
                aoAlterar={setIdsDasPermissoes}
              />
              <BotaoPrimario type="button" onClick={salvarPermissoes}>
                Salvar permiss??es
              </BotaoPrimario>
            </div>
          )}
        </CardPadrao>
      )}
    </div>
  )
}
