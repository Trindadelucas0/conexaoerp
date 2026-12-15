'use client'

import { FormEvent, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { classesCampo } from '@/components/ui/classes-campo'
import { Aviso, mensagemDeErroApi } from '@/components/pessoas/comum'
import { clienteHttp } from '@/services/api'

type Funcionario = { id: string; ativo: boolean; pessoa: { nome: string } }
type Programacao = { id: string; inicio: string; fim: string; dias: number; abonoDias: number; avisoEm: string | null; canceladoEm: string | null; motivoCancelamento: string | null }
type Periodo = { id: string | null; inicio: string; fim: string; limite: string; faltas: number | null; direito: number | null; saldo: number | null; programacoes: Programacao[] }
type Ferias = { nome: string; ativo: boolean; hoje: string; periodos: Periodo[] }
const dataBr = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/')

function Conteudo() {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])
  const [funcionarioId, setFuncionarioId] = useState('')
  const [dados, setDados] = useState<Ferias | null>(null)
  const [periodoId, setPeriodoId] = useState('')
  const [inicio, setInicio] = useState('')
  const [dias, setDias] = useState('14')
  const [abonoDias, setAbonoDias] = useState('0')
  const [descansoSemanal, setDescansoSemanal] = useState('0')
  const [concordancia, setConcordancia] = useState(false)
  const [avisoEm, setAvisoEm] = useState('')
  const [observacao, setObservacao] = useState('')
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    clienteHttp.get<Funcionario[]>('/beneficios-rh/funcionarios')
      .then(({ data }) => setFuncionarios(data))
      .catch((falha) => setErro(mensagemDeErroApi(falha, 'N??o foi poss??vel carregar os funcion??rios.')))
  }, [])

  async function carregar(id: string) {
    if (!id) { setDados(null); return }
    setErro('')
    try {
      const { data } = await clienteHttp.get<Ferias>(`/beneficios-rh/ferias/${id}`)
      setDados(data)
    } catch (falha) {
      setDados(null)
      setErro(mensagemDeErroApi(falha, 'N??o foi poss??vel carregar as f??rias.'))
    }
  }

  async function confirmarPeriodo(periodo: Periodo) {
    const faltas = window.prompt(`Faltas sem justificativa entre ${dataBr(periodo.inicio)} e ${dataBr(periodo.fim)}:`, String(periodo.faltas ?? 0))
    if (faltas === null) return
    const observacao = window.prompt('Refer??ncia da confer??ncia das faltas (m??nimo 3 caracteres):')?.trim()
    if (!observacao) return
    setOcupado(true)
    setErro('')
    try {
      await clienteHttp.put(`/beneficios-rh/ferias/${funcionarioId}/periodo`, { inicio: periodo.inicio, faltas: Number(faltas), observacao })
      setMensagem('Per??odo aquisitivo conferido.')
      await carregar(funcionarioId)
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'N??o foi poss??vel confirmar o per??odo.'))
    } finally {
      setOcupado(false)
    }
  }

  async function programar(evento: FormEvent) {
    evento.preventDefault()
    if (!funcionarioId || !periodoId) return
    setOcupado(true)
    setErro('')
    try {
      await clienteHttp.post(`/beneficios-rh/ferias/${funcionarioId}/programacoes`, {
        periodoId, inicio, dias: Number(dias), abonoDias: Number(abonoDias), descansoSemanal: Number(descansoSemanal),
        concordancia, avisoEm: avisoEm || null, observacao: observacao.trim(), operacaoId: crypto.randomUUID(),
      })
      setMensagem('F??rias programadas. Confira os avisos legais e a comunica????o ao funcion??rio.')
      await carregar(funcionarioId)
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'N??o foi poss??vel programar as f??rias.'))
    } finally {
      setOcupado(false)
    }
  }

  async function cancelar(programacaoId: string) {
    const motivo = window.prompt('Motivo do cancelamento (m??nimo 3 caracteres):')?.trim()
    if (!motivo) return
    setOcupado(true)
    setErro('')
    try {
      await clienteHttp.post(`/beneficios-rh/ferias/${funcionarioId}/programacoes/${programacaoId}/cancelar`, { motivo })
      setMensagem('Programa????o cancelada com registro do motivo.')
      await carregar(funcionarioId)
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'N??o foi poss??vel cancelar as f??rias.'))
    } finally {
      setOcupado(false)
    }
  }

  return <div className="space-y-6">
    <TituloPagina caminho="Pessoas > F??rias">F??rias</TituloPagina>
    {erro && <Aviso tipo="erro">{erro}</Aviso>}
    {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
    <CardPadrao titulo="Funcion??rio">
      <SelectPadrao rotulo="Funcion??rio" valor={funcionarioId} aoMudar={(id) => { setFuncionarioId(id); setPeriodoId(''); void carregar(id) }}
        opcoes={funcionarios.map((f) => ({ value: f.id, label: f.pessoa.nome + (f.ativo ? '' : ' (inativo)') }))} />
    </CardPadrao>
    {dados && <>
      <CardPadrao titulo={`Per??odos aquisitivos ?? ${dados.nome}`}>
        <div className="space-y-3">{dados.periodos.map((periodo) => <div key={periodo.inicio} className="rounded-md border p-4">
          <p className="font-medium">{dataBr(periodo.inicio)} a {dataBr(periodo.fim)} ?? limite {dataBr(periodo.limite)}</p>
          <p className="text-sm">Faltas: {periodo.faltas ?? 'n??o conferidas'} ?? Direito: {periodo.direito ?? '???'} dias ?? Saldo: {periodo.saldo ?? '???'} dias</p>
          {!periodo.id && periodo.fim < dados.hoje && <Button type="button" variant="outline" disabled={ocupado} onClick={() => void confirmarPeriodo(periodo)}>Conferir faltas</Button>}
          {periodo.programacoes.map((p) => <div key={p.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm">
            <span>{dataBr(p.inicio)} a {dataBr(p.fim)} ?? {p.dias} dias{p.abonoDias ? ` + ${p.abonoDias} dias de abono` : ''}{p.canceladoEm ? ' ?? Cancelada' : ''}</span>
            {!p.canceladoEm && <Button type="button" variant="outline" size="sm" disabled={ocupado} onClick={() => void cancelar(p.id)}>Cancelar</Button>}
          </div>)}
        </div>)}</div>
      </CardPadrao>
      <CardPadrao titulo="Programar f??rias" descricao="Escolha um per??odo conferido. O servidor valida saldo, fracionamento, datas e folgas.">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => void programar(e)}>
          <SelectPadrao rotulo="Per??odo aquisitivo" valor={periodoId} aoMudar={setPeriodoId}
            opcoes={dados.periodos.filter((p) => p.id && (p.saldo ?? 0) > 0).map((p) => ({ value: p.id!, label: `${dataBr(p.inicio)} a ${dataBr(p.fim)} ?? saldo ${p.saldo}` }))} />
          <label className="space-y-1 text-sm">In??cio<input type="date" className={classesCampo} value={inicio} onChange={(e) => setInicio(e.target.value)} required /></label>
          <label className="space-y-1 text-sm">Dias de f??rias<input type="number" min="5" max="30" className={classesCampo} value={dias} onChange={(e) => setDias(e.target.value)} required /></label>
          <label className="space-y-1 text-sm">Dias de abono<input type="number" min="0" max="10" className={classesCampo} value={abonoDias} onChange={(e) => setAbonoDias(e.target.value)} required /></label>
          <label className="space-y-1 text-sm">Descanso semanal (0 = domingo)<input type="number" min="0" max="6" className={classesCampo} value={descansoSemanal} onChange={(e) => setDescansoSemanal(e.target.value)} required /></label>
          <label className="space-y-1 text-sm">Aviso comunicado em<input type="date" className={classesCampo} value={avisoEm} onChange={(e) => setAvisoEm(e.target.value)} /></label>
          <label className="space-y-1 text-sm sm:col-span-2">Observa????o<input className={classesCampo} value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={300} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={concordancia} onChange={(e) => setConcordancia(e.target.checked)} /> Concord??ncia para fracionamento</label>
          <Button type="submit" disabled={!periodoId || !inicio || ocupado}>Programar f??rias</Button>
        </form>
      </CardPadrao>
    </>}
  </div>
}

export default function PaginaFerias() {
  return <ProtegerRota chaveDaPagina="ferias"><Conteudo /></ProtegerRota>
}
