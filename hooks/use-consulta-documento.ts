'use client'

/**
 * Hook compartilhado para o fluxo "blur no campo documento":
 *  1. Valida CPF/CNPJ
 *  2. (PJ) Busca dados na BrasilAPI ??? dedup garantido em brasil-api.ts
 *  3. Verifica duplicidade no ERP via /por-documento
 *
 * Prote????o de concorr??ncia:
 *  - consultandoRef (mutex): bloqueia nova execu????o enquanto uma j?? est?? em andamento
 *  - paramsRef: mant??m callbacks sempre atualizados sem invalidar useCallback
 */

import { useCallback, useRef, useState } from 'react'
import { buscarDadosCnpj, type DadosCnpj } from '@/lib/brasil-api'
import { clienteHttp } from '@/services/api'
import {
  normalizarCpf,
  normalizarCnpj,
  validarCpf,
  validarCnpj,
} from '@/lib/documentos'

export type RespostaPorDocumento = {
  encontrado: boolean
  pessoa?: { id: string; nome: string } | null
  papeis?: string[]
  [key: string]: unknown
}

type Params = {
  /** L?? o documento e tipo atuais do formul??rio sem causar stale closure. */
  getForm: () => { documento: string; tipo: 'PF' | 'PJ' }
  getModoEdicao: () => boolean
  /** Quando true, n??o dispara BrasilAPI nem verifica????o de duplicidade (modo visualiza????o). */
  getSomenteLeitura?: () => boolean
  /** Ex.: '/clientes/por-documento' */
  endpointPorDocumento: string
  tocarCampo: (campo: string) => void
  aoAplicarDadosCnpj: (dados: DadosCnpj) => void
  aoProcessarResposta: (data: RespostaPorDocumento) => void
}

type Retorno = {
  aoSairDocumento: () => Promise<void>
  carregandoBrasilApi: boolean
  verificandoDocumento: boolean
  erroConsultaCnpj: string
  limparErroConsulta: () => void
  resetarConsulta: () => void
}

export function useConsultaDocumento(params: Params): Retorno {
  // Ref de params: callbacks sempre frescos, sem invalidar useCallback
  const paramsRef = useRef(params)
  paramsRef.current = params

  // Mutex simples: impede 2?? execu????o paralela
  const consultandoRef = useRef(false)

  const [carregandoBrasilApi, setCarregandoBrasilApi] = useState(false)
  const [verificandoDocumento, setVerificandoDocumento] = useState(false)
  const [erroConsultaCnpj, setErroConsultaCnpj] = useState('')

  const limparErroConsulta = useCallback(() => {
    setErroConsultaCnpj('')
  }, [])

  const resetarConsulta = useCallback(() => {
    consultandoRef.current = false
    setCarregandoBrasilApi(false)
    setVerificandoDocumento(false)
    setErroConsultaCnpj('')
  }, [])

  const aoSairDocumento = useCallback(async () => {
    const p = paramsRef.current

    p.tocarCampo('documento')
    setErroConsultaCnpj('')
    if (p.getModoEdicao() || p.getSomenteLeitura?.()) return
    // Mutex: se j?? est?? consultando, ignora o 2?? blur
    if (consultandoRef.current) return

    const form = p.getForm()
    const nums =
      form.tipo === 'PF'
        ? normalizarCpf(form.documento)
        : normalizarCnpj(form.documento)

    if (form.tipo === 'PF') {
      if (nums.length !== 11 || !validarCpf(nums)) return
    } else {
      if (nums.length !== 14 || !validarCnpj(nums)) return
    }

    consultandoRef.current = true

    try {
      if (form.tipo === 'PJ') {
        setCarregandoBrasilApi(true)
        try {
          const dados = await buscarDadosCnpj(nums)
          if (dados) p.aoAplicarDadosCnpj(dados)
        } catch (erro) {
          setErroConsultaCnpj(
            erro instanceof Error
              ? erro.message
              : 'N??o foi poss??vel consultar a Receita Federal'
          )
        } finally {
          setCarregandoBrasilApi(false)
        }
      }

      setVerificandoDocumento(true)
      try {
        const { data } = await clienteHttp.get(
          `${p.endpointPorDocumento}/${nums}`,
        )
        p.aoProcessarResposta(data)
      } catch {
        // Ignora erros de duplicidade ??? n??o bloquear o usu??rio
      } finally {
        setVerificandoDocumento(false)
      }
    } finally {
      setCarregandoBrasilApi(false)
      consultandoRef.current = false
    }
  }, [])

  return {
    aoSairDocumento,
    carregandoBrasilApi,
    verificandoDocumento,
    erroConsultaCnpj,
    limparErroConsulta,
    resetarConsulta,
  }
}
