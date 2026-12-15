'use client'

import { usePathname } from 'next/navigation'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { CATALOGO_TELAS, chaveLiberacao, type TelaCatalogo } from '@/lib/liberacoes'
import { paginasPermitidas } from '@/lib/perfil-design-cliente'

/** Tela do cat??logo que corresponde ao endere??o atual (o caminho mais espec??fico vence). */
export function telaDoCaminho(caminho: string | null): TelaCatalogo | undefined {
  if (!caminho) return undefined
  let melhor: { chave: string; tamanho: number } | undefined
  for (const p of paginasPermitidas) {
    // "Contas" abre dentro de Configura????es (?aba=???): o endere??o ?? da tela Configura????es.
    if (p.caminho.includes('?')) continue
    const base = p.caminho
    if (caminho !== base && !caminho.startsWith(`${base}/`)) continue
    if (!melhor || base.length > melhor.tamanho) melhor = { chave: p.chave, tamanho: base.length }
  }
  return melhor ? CATALOGO_TELAS.find((t) => t.chave === melhor!.chave) : undefined
}

/**
 * Permiss??o "modulo:acao". Al??m da permiss??o do m??dulo, respeita o detalhe por tela:
 * se o cargo tirou aquela a????o da tela onde a pessoa est??, devolve false.
 */
export function usePermissao(chaveDaPermissao: string): boolean {
  const { perfil } = useSessaoDoUsuario()
  const caminho = usePathname()

  if (!perfil) return false
  if (perfil.ehAdmin) return true
  if (!perfil.permissoesEfetivas.includes(chaveDaPermissao)) return false

  const [modulo, acao] = chaveDaPermissao.split(':')
  const tela = telaDoCaminho(caminho)
  if (tela && tela.modulo === modulo && (tela.acoes as readonly string[]).includes(acao)) {
    return !(perfil.bloqueiosEfetivos ?? []).includes(chaveLiberacao(tela.chave, acao))
  }
  return true
}

/**
 * Libera????o detalhada de uma tela: a????o especial ("finalizar") ou bloco de campos
 * ("campo:preco-venda"). Liberado por padr??o; false s?? quando o cargo bloqueou.
 */
export function useLiberacao(tela: string, item: string): boolean {
  const { perfil } = useSessaoDoUsuario()
  if (!perfil) return false
  if (perfil.ehAdmin) return true
  return !(perfil.bloqueiosEfetivos ?? []).includes(chaveLiberacao(tela, item))
}
