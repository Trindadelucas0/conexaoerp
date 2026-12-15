import { describe, expect, it } from 'vitest'
import { sugerirUnidadeLogisticaDeEntrada } from './sugerir-unidade-logistica'

describe('sugerirUnidadeLogisticaDeEntrada', () => {
  it('preenche log??stica vazia com unidade de entrada diferente da venda', () => {
    expect(
      sugerirUnidadeLogisticaDeEntrada({
        unidadeVenda: 'UN',
        unidadeLogisticaAtual: '',
        unidadeEntrada: 'CX',
      })
    ).toBe('CX')
  })

  it('n??o sobrescreve log??stica j?? preenchida', () => {
    expect(
      sugerirUnidadeLogisticaDeEntrada({
        unidadeVenda: 'UN',
        unidadeLogisticaAtual: 'FD',
        unidadeEntrada: 'CX',
      })
    ).toBe('FD')
  })

  it('n??o preenche quando entrada ?? igual ?? venda', () => {
    expect(
      sugerirUnidadeLogisticaDeEntrada({
        unidadeVenda: 'UN',
        unidadeLogisticaAtual: '',
        unidadeEntrada: 'UN',
      })
    ).toBe('')
  })
})
