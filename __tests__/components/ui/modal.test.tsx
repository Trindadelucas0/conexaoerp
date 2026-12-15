import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Modal } from '@/components/ui/modal'

describe('Modal', () => {
  it('n??o renderiza nada quando aberto=false', () => {
    render(
      <Modal aberto={false} aoFechar={vi.fn()} titulo="Teste">
        <p>Conte??do</p>
      </Modal>
    )
    expect(screen.queryByText('Teste')).not.toBeInTheDocument()
    expect(screen.queryByText('Conte??do')).not.toBeInTheDocument()
  })

  it('renderiza t??tulo quando aberto=true', () => {
    render(
      <Modal aberto={true} aoFechar={vi.fn()} titulo="Meu Modal">
        <p>Corpo do modal</p>
      </Modal>
    )
    expect(screen.getByText('Meu Modal')).toBeInTheDocument()
  })

  it('renderiza o conte??do filho quando aberto', () => {
    render(
      <Modal aberto={true} aoFechar={vi.fn()} titulo="Modal">
        <p data-testid="corpo">Conte??do interno</p>
      </Modal>
    )
    expect(screen.getByTestId('corpo')).toBeInTheDocument()
    expect(screen.getByText('Conte??do interno')).toBeInTheDocument()
  })

  it('renderiza descri????o quando fornecida', () => {
    render(
      <Modal
        aberto={true}
        aoFechar={vi.fn()}
        titulo="Modal"
        descricao="Descri????o do modal"
      >
        <span />
      </Modal>
    )
    expect(screen.getByText('Descri????o do modal')).toBeInTheDocument()
  })

  it('n??o renderiza descri????o quando n??o fornecida', () => {
    render(
      <Modal aberto={true} aoFechar={vi.fn()} titulo="Modal Sem Descri????o">
        <span />
      </Modal>
    )
    expect(screen.queryByRole('paragraph')).not.toBeInTheDocument()
  })

  it('chama aoFechar ao clicar no bot??o X', () => {
    const aoFechar = vi.fn()
    render(
      <Modal aberto={true} aoFechar={aoFechar} titulo="Modal">
        <span />
      </Modal>
    )
    fireEvent.click(screen.getByRole('button', { name: /fechar/i }))
    expect(aoFechar).toHaveBeenCalledTimes(1)
  })

  it('mant??m o modal aberto ao clicar fora do conte??do', () => {
    const aoFechar = vi.fn()
    const { container } = render(
      <Modal aberto={true} aoFechar={aoFechar} titulo="Modal">
        <span />
      </Modal>
    )
    // O overlay ?? o div com fixed inset-0
    const overlay = container.firstChild as HTMLElement
    fireEvent.click(overlay)
    expect(aoFechar).not.toHaveBeenCalled()
  })

  it('n??o chama aoFechar ao clicar dentro do conte??do', () => {
    const aoFechar = vi.fn()
    render(
      <Modal aberto={true} aoFechar={aoFechar} titulo="Modal">
        <button>Bot??o interno</button>
      </Modal>
    )
    fireEvent.click(screen.getByText('Bot??o interno'))
    expect(aoFechar).not.toHaveBeenCalled()
  })

  it('renderiza rodap?? quando fornecido', () => {
    render(
      <Modal
        aberto={true}
        aoFechar={vi.fn()}
        titulo="Modal"
        rodape={<button>Salvar</button>}
      >
        <span />
      </Modal>
    )
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument()
  })
})
