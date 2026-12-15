import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PaginaRelatorioComissao from '@/app/relatorios/comissao/page'
import type { PerfilDoUsuario } from '@/types/sessao'

const mocks = vi.hoisted(() => ({ replace: vi.fn(), perfil: null as PerfilDoUsuario | null }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }))
vi.mock('@/components/compartilhado/sessao-do-usuario', () => ({
  useSessaoDoUsuario: () => ({ perfil: mocks.perfil, carregando: false, estaAutenticado: true }),
}))
vi.mock('@/components/relatorios/visao-vendas', () => ({
  RelatorioComissao: () => 'Relat??rio mensal de comiss??o',
}))

describe('rota Comiss??o de vendas', () => {
  afterEach(cleanup)
  beforeEach(() => {
    mocks.replace.mockClear()
    mocks.perfil = {
      paginasPermitidas: [{ chave: 'comissao-vendas', caminho: '/relatorios/comissao', rotulo: 'Comiss??o de vendas' }],
    } as PerfilDoUsuario
  })

  it('abre o relat??rio autorizado pelo menu sem redirecionar para In??cio', async () => {
    render(createElement(PaginaRelatorioComissao))
    expect(screen.getByText('Relat??rio mensal de comiss??o')).toBeTruthy()
    await waitFor(() => expect(mocks.replace).not.toHaveBeenCalled())
  })

  it('mant??m a prote????o para quem n??o tem acesso ?? p??gina', async () => {
    mocks.perfil = { paginasPermitidas: [] } as unknown as PerfilDoUsuario
    render(createElement(PaginaRelatorioComissao))
    expect(screen.queryByText('Relat??rio mensal de comiss??o')).toBeNull()
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/inicio'))
  })
})
