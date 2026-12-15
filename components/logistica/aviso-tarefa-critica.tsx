'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { clienteHttp } from '@/services/api'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { Button } from '@/components/ui/button'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'

/** Mesma chave da tela Minha miss??o: a pessoa ligou "dispon??vel" neste aparelho. */
const CHAVE_DISPONIVEL = 'separacao-disponivel'
const INTERVALO_MS = 5000
/** A tela Minha miss??o escuta este evento para se atualizar na hora. */
export const EVENTO_CONVOCACAO = 'logistica:convocacao'

type Interrupcao = { id: string; atividade: string; descricao: string; trabalhoAtual: string; pedidaEm: string; prazoEm: string }

/**
 * Aviso de tarefa cr??tica: aparece no topo de qualquer tela para quem est?? dispon??vel no coletor,
 * porque a pessoa pode estar na tela de execu????o de uma tarefa ou em outra tela do sistema.
 * Fica no fluxo da p??gina (empurra o conte??do para baixo), sem cobrir campos nem bot??es.
 */
export function AvisoTarefaCritica() {
  const router = useRouter()
  const { estaAutenticado } = useSessaoDoUsuario()
  const [pedido, setPedido] = useState<Interrupcao | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const [atendendo, setAtendendo] = useState(false)
  const [erro, setErro] = useState('')
  const audio = useRef<AudioContext | null>(null)
  const avisado = useRef('')

  const consultar = useCallback(async () => {
    if (typeof window === 'undefined' || sessionStorage.getItem(CHAVE_DISPONIVEL) !== '1') {
      setPedido(null)
      return
    }
    try {
      const { data } = await clienteHttp.get<{ interrupcao: Interrupcao | null }>('/missoes-separacao/chamado')
      setPedido(data.interrupcao ?? null)
    } catch {
      // Sem resposta: mant??m o que est?? na tela e tenta de novo no pr??ximo ciclo.
    }
  }, [])

  useEffect(() => {
    if (!estaAutenticado) return
    void consultar()
    const t = setInterval(() => void consultar(), INTERVALO_MS)
    return () => clearInterval(t)
  }, [estaAutenticado, consultar])

  // O navegador s?? libera som depois de um gesto da pessoa: prepara no primeiro toque.
  useEffect(() => {
    const preparar = () => {
      if (audio.current) return
      try {
        audio.current = new AudioContext()
      } catch {
        audio.current = null
      }
    }
    window.addEventListener('pointerdown', preparar, { once: true })
    return () => window.removeEventListener('pointerdown', preparar)
  }, [])

  useEffect(() => {
    if (!pedido) return
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [pedido])

  useEffect(() => {
    if (!pedido || avisado.current === pedido.id) return
    avisado.current = pedido.id
    setErro('')
    try {
      navigator.vibrate?.([400, 150, 400, 150, 400])
    } catch {
      /* sem vibra????o */
    }
    const ctx = audio.current
    if (!ctx) return
    try {
      void ctx.resume()
      for (const [i, freq] of [1175, 880, 1175, 880].entries()) {
        const osc = ctx.createOscillator()
        const ganho = ctx.createGain()
        osc.frequency.value = freq
        ganho.gain.value = 0.25
        osc.connect(ganho).connect(ctx.destination)
        const t = ctx.currentTime + i * 0.22
        osc.start(t)
        osc.stop(t + 0.16)
      }
    } catch {
      /* sem som */
    }
  }, [pedido])

  async function atender() {
    setAtendendo(true)
    setErro('')
    try {
      await clienteHttp.post('/missoes-separacao/interrupcao/atender')
      setPedido(null)
      window.dispatchEvent(new Event(EVENTO_CONVOCACAO))
      router.push('/separacao/missao')
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel atender a tarefa cr??tica.'))
      void consultar()
    } finally {
      setAtendendo(false)
    }
  }

  if (!pedido && !erro) return null

  const restam = pedido ? Math.max(0, Math.ceil((new Date(pedido.prazoEm).getTime() - agora) / 1000)) : 0

  return (
    <section
      role="alert"
      aria-label="Tarefa cr??tica esperando"
      className="flex flex-col gap-3 border-b-2 border-red-700 bg-red-50 px-4 py-3 text-red-950 print:hidden sm:flex-row sm:items-center dark:bg-red-950 dark:text-red-50"
    >
      {pedido ? (
        <>
          <AlertTriangle className="size-6 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-base font-bold">Tarefa cr??tica esperando: {pedido.descricao}</p>
            <p>
              Termine o que est?? na m??o e toque em ???Atender tarefa cr??tica???. Sua {pedido.trabalhoAtual} fica pausada e volta para voc?? depois.
            </p>
            <p className="font-medium">Confirme em at?? {restam} s. Sem confirma????o, o pedido vai para outra pessoa.</p>
            {erro ? <p className="font-semibold">Erro: {erro}</p> : null}
          </div>
          <Button
            type="button"
            size="lg"
            name="atender-tarefa-critica"
            className="min-h-12 shrink-0 bg-red-700 text-base text-white hover:bg-red-800"
            disabled={atendendo}
            onClick={() => void atender()}
          >
            {atendendo ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Atendendo...
              </>
            ) : (
              'Atender tarefa cr??tica'
            )}
          </Button>
        </>
      ) : (
        <>
          <p className="min-w-0 flex-1 text-sm font-medium">{erro}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setErro('')}>
            Fechar aviso
          </Button>
        </>
      )}
    </section>
  )
}
