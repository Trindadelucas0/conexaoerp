import { describe, expect, it } from 'vitest'
import { extrairMensagemApi } from './extrair-mensagem-api'

function erroAxios(status: number, data?: unknown) {
  return { response: { status, data } }
}

describe('extrairMensagemApi', () => {
  it('devolve a mensagem da Focus em 502 com corpo { mensagem }', () => {
    const msg =
      'Inconsist??ncia com a Focus ao baixar o PDF: Focus NFe n??o respondeu em 20s'
    expect(extrairMensagemApi(erroAxios(502, { mensagem: msg }), 'Falha ao baixar PDF.')).toBe(
      msg
    )
  })

  it('em 502 sem corpo usa o padr??o do PDF e n??o cita ZapSign', () => {
    const padrao = 'N??o foi poss??vel baixar o PDF.'
    const texto = extrairMensagemApi(erroAxios(502), padrao)
    expect(texto).toBe(padrao)
    expect(texto.toLowerCase()).not.toContain('zapsign')
  })

  it('em 502 sem corpo e sem padr??o usa servi??o indispon??vel gen??rico', () => {
    const texto = extrairMensagemApi(erroAxios(503), '')
    expect(texto).toBe('Servi??o indispon??vel. Tente novamente em instantes.')
    expect(texto.toLowerCase()).not.toContain('zapsign')
  })

  it('em 502 com Blob ainda n??o parseado usa o padr??o (n??o ZapSign)', () => {
    const blob = new Blob(['Bad Gateway'], { type: 'text/html' })
    const padrao = 'Falha ao baixar PDF.'
    const texto = extrairMensagemApi(erroAxios(502, blob), padrao)
    expect(texto).toBe(padrao)
    expect(texto.toLowerCase()).not.toContain('zapsign')
  })
})
