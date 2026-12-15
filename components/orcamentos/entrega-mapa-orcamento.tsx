'use client'

/**
 * Or??amento ??? Endere??o de entrega: o vendedor marca no mapa o local exato da entrega
 * (fica salvo para o motorista) e calcula o frete pela rota a partir do ponto de sa??da,
 * com o ve??culo da entrega (equipe padr??o: 1 motorista + 1 ajudante por ve??culo).
 *
 * O peso do pedido (peso do produto ?? quantidade) indica o ve??culo: o mais leve que leva
 * tudo. O vendedor pode trocar e usar mais de um ve??culo igual (ex.: 2 ?? Caminh??o 3/4
 * quando o cliente n??o recebe caminh??o ba??); o frete multiplica pela quantidade.
 */
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { LocateFixed, MapPinned, Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SeletorLocalMapa } from '@/components/mapa/seletor-local-mapa'
import { Aviso, SelectNativo } from '@/components/pessoas/comum'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { formatarMoeda } from '@/lib/rh/folha'
import {
  CONFIG_FRETE_PADRAO,
  AJUDANTES_PADRAO,
  calcularFrete,
  descricaoVeiculos,
  faltaCapacidade,
  ordenarVeiculosPorPeso,
  pendenciaVeiculo,
  pontoValido,
  quantidadeMinimaVeiculos,
  sugerirVeiculo,
  validarConfigFrete,
  type CalculoFreteSalvo,
  type ConfigFrete,
  type PontoMapa,
  type VeiculoFrete,
} from '@/lib/frete'
import type { EnderecoOrcamento } from '@/lib/orcamento-api'

type Veiculo = VeiculoFrete & { id: string; ativo?: boolean }
type Rota = { distanciaKm: number; tempoMin: number; fonte: 'rota' | 'linha_reta'; tracado: [number, number][] }

type ItemPeso = { produtoId: string | null; quantidade: number; descricao?: string }
type PesoPedido = { pesoTotalKg: number; itensSemPeso: string[] }

function enderecoEmTexto(e: EnderecoOrcamento) {
  return [e.logradouro && `${e.logradouro}${e.numero ? `, ${e.numero}` : ''}`, e.bairro, e.cidade, e.uf].filter(Boolean).join(', ')
}

const formatarKg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`

export function EntregaMapaOrcamento({
  itens,
  endereco,
  aoMudarEndereco,
  calculo,
  aoMudarCalculo,
  valorFreteAtual,
  aoUsarValorFrete,
  bloqueado,
}: {
  itens: ItemPeso[]
  endereco: EnderecoOrcamento
  aoMudarEndereco: Dispatch<SetStateAction<EnderecoOrcamento>>
  calculo: CalculoFreteSalvo | null | undefined
  aoMudarCalculo: (c: CalculoFreteSalvo | null) => void
  valorFreteAtual: number
  aoUsarValorFrete: (valor: number) => void
  bloqueado: boolean
}) {
  const [config, setConfig] = useState<ConfigFrete>(CONFIG_FRETE_PADRAO)
  const [veiculos, setVeiculos] = useState<Veiculo[]>([])
  const [veiculoId, setVeiculoId] = useState(calculo?.tipoVeiculoId ?? '')
  const [quantidade, setQuantidade] = useState(Math.max(1, calculo?.quantidadeVeiculos ?? 1))
  const [peso, setPeso] = useState<PesoPedido | null>(null)
  // Com frete j?? salvo ou troca feita pelo vendedor, a sugest??o por peso n??o mexe na escolha.
  const escolhaManual = useRef(!!calculo)
  const [rota, setRota] = useState<Rota | null>(
    calculo ? { distanciaKm: calculo.distanciaKm, tempoMin: calculo.tempoViagemMin, fonte: calculo.fonteRota, tracado: [] } : null
  )
  const [calculando, setCalculando] = useState(false)
  const [erro, setErro] = useState('')
  const [localizando, setLocalizando] = useState(false)
  const [avisoLocal, setAvisoLocal] = useState<{ tipo: 'sucesso' | 'alerta' | 'erro'; texto: string } | null>(null)
  const ultimaTentativa = useRef('')

  useEffect(() => {
    Promise.all([
      clienteHttp.get<{ config: ConfigFrete }>('/configuracoes/frete'),
      clienteHttp.get<{ tiposVeiculo?: Veiculo[] }>('/tipos-veiculo'),
    ])
      .then(([c, v]) => {
        setConfig(c.data.config)
        const ativos = ordenarVeiculosPorPeso((v.data.tiposVeiculo ?? []).filter((x) => x.ativo !== false))
        setVeiculos(ativos)
        setVeiculoId((atual) => atual || ativos[0]?.id || '')
      })
      .catch(() => undefined)
  }, [])

  const destino: PontoMapa | null =
    endereco.latitude != null && endereco.longitude != null ? { latitude: endereco.latitude, longitude: endereco.longitude } : null
  // Peso do pedido: recalcula quando os itens mudam (com uma pequena espera enquanto digita).
  const chaveItens = itens
    .filter((i) => i.produtoId && i.quantidade > 0)
    .map((i) => `${i.produtoId}:${i.quantidade}`)
    .join('|')
  useEffect(() => {
    if (!chaveItens) {
      setPeso({ pesoTotalKg: 0, itensSemPeso: [] })
      return
    }
    const timer = setTimeout(() => {
      clienteHttp
        .post<PesoPedido>('/frete/peso', {
          itens: itens.map((i) => ({ produtoId: i.produtoId, quantidade: i.quantidade, descricao: i.descricao })),
        })
        .then((r) => setPeso(r.data))
        .catch(() => setPeso(null))
    }, 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveItens])

  const pesoKg = peso?.pesoTotalKg ?? 0
  const sugestao = useMemo(() => (pesoKg > 0 ? sugerirVeiculo(veiculos, pesoKg) : null), [veiculos, pesoKg])

  // Sem escolha do vendedor, segue o ve??culo indicado pelo peso.
  useEffect(() => {
    if (escolhaManual.current || !sugestao) return
    setVeiculoId(sugestao.veiculo.id)
    setQuantidade(sugestao.quantidade)
  }, [sugestao])

  function escolherVeiculo(id: string) {
    escolhaManual.current = true
    setVeiculoId(id)
    const v = veiculos.find((x) => x.id === id)
    setQuantidade(v ? quantidadeMinimaVeiculos(v, pesoKg) : 1)
  }

  function usarSugestao() {
    if (!sugestao) return
    escolhaManual.current = false
    setVeiculoId(sugestao.veiculo.id)
    setQuantidade(sugestao.quantidade)
  }

  const veiculo = veiculos.find((v) => v.id === veiculoId)
  const semCapacidade = veiculo ? faltaCapacidade(veiculo, quantidade, pesoKg) : ''
  const ehSugestao = !!sugestao && sugestao.veiculo.id === veiculoId && sugestao.quantidade === quantidade
  const faltaConfig = Object.keys(validarConfigFrete(config)).length
    ? 'Preencha os custos em Configura????es ??? Log??stica ??? Frete.'
    : !config.origem
      ? 'Marque o ponto de sa??da dos ve??culos em Configura????es ??? Log??stica ??? Frete.'
      : ''
  const faltaVeiculo = pendenciaVeiculo(veiculo)

  const resultado = useMemo(() => {
    if (!rota || !veiculo || faltaVeiculo || faltaConfig) return null
    return calcularFrete(config, veiculo, {
      distanciaKm: rota.distanciaKm,
      tempoViagemMin: rota.tempoMin,
      ajudantes: AJUDANTES_PADRAO,
      quantidadeVeiculos: quantidade,
    })
  }, [rota, veiculo, faltaVeiculo, faltaConfig, config, quantidade])

  function marcar(p: (PontoMapa & { descricao?: string }) | null) {
    aoMudarEndereco((atual) => ({ ...atual, latitude: p?.latitude ?? null, longitude: p?.longitude ?? null }))
    setRota(null)
    aoMudarCalculo(null)
    setAvisoLocal(null)
  }

  const enderecoPreenchido = !!(endereco.cidade.trim() && (endereco.logradouro.trim() || endereco.bairro.trim()))
  const chaveEndereco = [endereco.cep, endereco.logradouro, endereco.numero, endereco.bairro, endereco.cidade, endereco.uf]
    .map((x) => x.trim().toLowerCase())
    .join('|')

  /** Marca no mapa o endere??o digitado nos campos de cima (sem precisar digitar de novo). */
  async function localizarEnderecoDigitado() {
    if (!enderecoPreenchido) {
      setAvisoLocal({ tipo: 'alerta', texto: 'Preencha logradouro (ou bairro) e cidade acima para localizar no mapa.' })
      return
    }
    ultimaTentativa.current = chaveEndereco
    setLocalizando(true)
    setAvisoLocal(null)
    try {
      const { data } = await clienteHttp.post<{
        resultado: (PontoMapa & { descricao: string; precisao: 'endereco' | 'rua' | 'bairro' | 'cidade' }) | null
      }>('/frete/localizar-endereco', {
        endereco: { cep: endereco.cep, logradouro: endereco.logradouro, numero: endereco.numero, bairro: endereco.bairro, cidade: endereco.cidade, uf: endereco.uf },
      })
      const r = data.resultado
      if (!r) {
        setAvisoLocal({ tipo: 'alerta', texto: 'N??o encontrei este endere??o no mapa. Clique no mapa no local da entrega.' })
        return
      }
      aoMudarEndereco((atual) => ({ ...atual, latitude: r.latitude, longitude: r.longitude }))
      setRota(null)
      aoMudarCalculo(null)
      const textos = {
        endereco: { tipo: 'sucesso' as const, texto: 'Endere??o localizado no mapa. Confira o marcador e arraste se precisar.' },
        rua: { tipo: 'alerta' as const, texto: 'Localizei a rua, mas n??o o n??mero. Arraste o marcador at?? a casa/port??o.' },
        bairro: { tipo: 'alerta' as const, texto: 'Localizei s?? o bairro (ponto aproximado). Arraste o marcador at?? o local exato da entrega.' },
        cidade: { tipo: 'alerta' as const, texto: 'Localizei s?? a cidade. Aproxime o mapa e clique no local exato da entrega.' },
      }
      setAvisoLocal(textos[r.precisao])
    } catch (e) {
      setAvisoLocal({ tipo: 'erro', texto: extrairMensagemApi(e, 'N??o foi poss??vel localizar o endere??o.') })
    } finally {
      setLocalizando(false)
    }
  }

  // Sem ponto marcado: assim que o endere??o de cima estiver preenchido, localiza sozinho (uma vez por endere??o).
  useEffect(() => {
    if (bloqueado || destino || !enderecoPreenchido || localizando) return
    if (ultimaTentativa.current === chaveEndereco) return
    const timer = setTimeout(() => void localizarEnderecoDigitado(), 1500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveEndereco, enderecoPreenchido, bloqueado, destino === null])

  async function calcular() {
    if (!destino || !pontoValido(destino)) return setErro('Marque no mapa o local da entrega.')
    if (faltaConfig) return setErro(faltaConfig)
    if (faltaVeiculo) return setErro(faltaVeiculo)
    setErro('')
    setCalculando(true)
    try {
      const { data } = await clienteHttp.post<Rota>('/frete/rota', { destino })
      setRota(data)
    } catch (e) {
      setErro(extrairMensagemApi(e, 'N??o foi poss??vel calcular a rota.'))
    } finally {
      setCalculando(false)
    }
  }

  function usarValor() {
    if (!resultado || !rota || !veiculo || semCapacidade) return
    aoUsarValorFrete(resultado.preco)
    aoMudarCalculo({
      tipoVeiculoId: veiculo.id,
      tipoVeiculoNome: veiculo.nome,
      quantidadeVeiculos: quantidade,
      pesoTotalKg: pesoKg,
      ajudantes: AJUDANTES_PADRAO,
      distanciaKm: rota.distanciaKm,
      tempoViagemMin: rota.tempoMin,
      fonteRota: rota.fonte,
      valorCalculado: resultado.preco,
      calculadoEm: new Date().toISOString(),
    })
  }

  const enderecoTexto = enderecoEmTexto(endereco)

  return (
    <div className="space-y-4 rounded-lg border border-border p-3">
      <div className="flex items-center gap-2">
        <MapPinned className="size-4 text-primary" aria-hidden />
        <p className="text-sm font-semibold">Local da entrega no mapa</p>
      </div>
      <p className="text-xs text-muted-foreground">
        O endere??o digitado acima ?? localizado no mapa automaticamente. Ajuste o marcador at?? o ponto exato (port??o, doca) ??? ele vai
        junto para o pedido e aparece para o motorista com rota no Google Maps e Waze.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <BotaoPrimario type="button" onClick={() => void localizarEnderecoDigitado()} disabled={bloqueado || localizando || !enderecoPreenchido}>
          <LocateFixed className="size-4" />
          {localizando ? 'Localizando endere??o...' : destino ? 'Localizar de novo o endere??o acima' : 'Localizar no mapa o endere??o acima'}
        </BotaoPrimario>
        {!enderecoPreenchido && <span className="text-xs text-muted-foreground">Preencha logradouro e cidade acima (ou use ???Usar endere??o do cadastro???).</span>}
        {localizando && <span className="text-xs text-muted-foreground">Procurando do mais preciso ao aproximado??? pode levar alguns segundos.</span>}
      </div>
      {avisoLocal && <Aviso tipo={avisoLocal.tipo}>{avisoLocal.texto}</Aviso>}
      <SeletorLocalMapa
        nome="entrega"
        rotulo="Local da entrega"
        ponto={destino}
        origem={config.origem}
        tracado={rota?.tracado}
        enderecoSugerido={enderecoTexto}
        aoMudar={marcar}
        desabilitado={bloqueado}
      />
      <InputPadrao
        rotulo="Ponto de refer??ncia para o motorista"
        name="entrega-referencia"
        placeholder="Ex.: port??o azul, ao lado da padaria; entrar pela rua de tr??s"
        value={endereco.referencia ?? ''}
        disabled={bloqueado}
        onChange={(e) => {
          const referencia = e.target.value
          aoMudarEndereco((atual) => ({ ...atual, referencia }))
        }}
      />

      <div className="space-y-3 border-t border-border pt-3">
        <div className="flex items-center gap-2">
          <Route className="size-4 text-primary" aria-hidden />
          <p className="text-sm font-semibold">Frete pela rota</p>
        </div>
        {faltaConfig && <Aviso tipo="alerta">{faltaConfig}</Aviso>}
        <div className="space-y-1 text-sm">
          <p>
            Peso do pedido: <strong>{peso ? formatarKg(pesoKg) : '???'}</strong>
            {sugestao && (
              <>
                {' '}?? Ve??culo indicado: <strong>{descricaoVeiculos(sugestao.veiculo.nome, sugestao.quantidade)}</strong>
              </>
            )}
          </p>
          {peso && peso.itensSemPeso.length > 0 && (
            <p className="text-xs text-amber-700">
              Sem peso cadastrado (n??o entram na soma): {peso.itensSemPeso.join(', ')}. Cadastre o peso em Produtos.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <SelectNativo
            className="min-w-[16rem] sm:w-1/3"
            rotulo="Ve??culo"
            name="entrega-veiculo"
            valor={veiculoId}
            disabled={bloqueado}
            aoMudar={escolherVeiculo}
            opcoes={veiculos.map((v) => ({
              valor: v.id,
              rotulo: Number(v.pesoMaximoKg) > 0 ? `${v.nome} (at?? ${formatarKg(Number(v.pesoMaximoKg))})` : v.nome,
            }))}
            placeholder={veiculos.length ? 'Selecione...' : 'Cadastre em Tipos de Ve??culos'}
          />
          <div className="w-40 space-y-1">
            <label htmlFor="entrega-quantidade-veiculos" className="text-sm font-medium">
              Quantidade de ve??culos
            </label>
            <input
              id="entrega-quantidade-veiculos"
              name="entrega-quantidade-veiculos"
              type="number"
              min={1}
              max={20}
              step={1}
              inputMode="numeric"
              disabled={bloqueado}
              value={quantidade}
              onChange={(e) => {
                escolhaManual.current = true
                setQuantidade(Math.min(20, Math.max(1, Math.floor(Number(e.target.value) || 1))))
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          {sugestao && !ehSugestao && (
            <Button type="button" variant="outline" onClick={usarSugestao} disabled={bloqueado}>
              Voltar ao indicado ({descricaoVeiculos(sugestao.veiculo.nome, sugestao.quantidade)})
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Cada ve??culo leva 1 motorista e 1 ajudante. Se o cliente n??o recebe o ve??culo indicado (ex.: falta de espa??o para ba??),
          escolha um menor e aumente a quantidade.
        </p>
        {semCapacidade && <Aviso tipo="erro">{semCapacidade}</Aviso>}
        {veiculo && faltaVeiculo && <Aviso tipo="alerta">{faltaVeiculo}</Aviso>}
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <Button type="button" variant="outline" onClick={() => void calcular()} disabled={bloqueado || calculando || !destino}>
          <Route className="size-4" />
          {calculando ? 'Calculando rota...' : rota ? 'Recalcular rota' : 'Calcular frete pela rota'}
        </Button>
        {!destino && <p className="text-xs text-muted-foreground">Marque o local da entrega no mapa para calcular.</p>}

        {rota && (
          <p className="text-sm">
            Rota at?? o cliente: <strong>{rota.distanciaKm.toLocaleString('pt-BR')} km</strong> ?? cerca de <strong>{rota.tempoMin} min</strong>
            {rota.fonte === 'linha_reta' && (
              <span className="block text-xs text-amber-700">
                O servi??o de rotas n??o respondeu ??? dist??ncia estimada em linha reta + 30%. Confira antes de fechar.
              </span>
            )}
          </p>
        )}
        {resultado && (
          <div className="space-y-3">
            <p className="text-sm">
              Frete calculado: <strong className="text-base">{formatarMoeda(resultado.preco)}</strong>
              {resultado.quantidadeVeiculos > 1 && (
                <span className="text-muted-foreground">
                  {' '}({resultado.quantidadeVeiculos} ?? {formatarMoeda(resultado.precoPorVeiculo)} por ve??culo)
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <BotaoPrimario type="button" onClick={usarValor} disabled={bloqueado || !!semCapacidade}>
                Usar {formatarMoeda(resultado.preco)} como frete do or??amento
              </BotaoPrimario>
              {semCapacidade && <span className="text-xs text-destructive">Ajuste ve??culo ou quantidade para o peso do pedido.</span>}
              {calculo && Math.abs(valorFreteAtual - calculo.valorCalculado) < 0.005 && (
                <span className="text-xs text-emerald-700">
                  ??? Frete do or??amento = valor calculado ({descricaoVeiculos(calculo.tipoVeiculoNome, calculo.quantidadeVeiculos)})
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
