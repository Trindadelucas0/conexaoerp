import { describe, expect, it } from 'vitest'
import {
  extrairSerieNumeroChave,
  prefixoNumeroDocumento,
  tituloAnaliseEntrada,
} from './chave-acesso-nfe'

describe('extrairSerieNumeroChave', () => {
  it('l?? s??rie e n??mero de chave NFe 44 d??gitos', () => {
    const chave = '53260801637895007498550060014735781685508775'
    expect(extrairSerieNumeroChave(chave)).toEqual({ serie: '6', numero: '1473578' })
  })

  it('aceita chave com m??scara e zera zeros ?? esquerda', () => {
    const chave = '35-2608-01637895007498-55-001-000265112-168550877-5'
    expect(extrairSerieNumeroChave(chave)).toEqual({ serie: '1', numero: '265112' })
  })

  it('n??o inventa n??mero se a chave n??o tem 44 d??gitos', () => {
    expect(extrairSerieNumeroChave('abc')).toEqual({ serie: null, numero: null })
    expect(extrairSerieNumeroChave('123')).toEqual({ serie: null, numero: null })
  })
})

describe('tituloAnaliseEntrada', () => {
  it('comp??e o h1 com prefixo do tipo', () => {
    expect(tituloAnaliseEntrada('nfe55', '1473578')).toBe('An??lise de entrada ?? NF 1473578')
    expect(tituloAnaliseEntrada('cte', '5406')).toBe('An??lise de entrada ?? CT-e 5406')
    expect(tituloAnaliseEntrada('nfse', '99')).toBe('An??lise de entrada ?? NFS-e 99')
  })

  it('omite o n??mero quando n??o h?? extra????o', () => {
    expect(tituloAnaliseEntrada('nfe55', null)).toBe('An??lise de entrada')
  })

  it('prefixoNumeroDocumento cobre os tr??s tipos', () => {
    expect(prefixoNumeroDocumento('nfe55')).toBe('NF')
    expect(prefixoNumeroDocumento('cte')).toBe('CT-e')
    expect(prefixoNumeroDocumento('nfse')).toBe('NFS-e')
  })
})
