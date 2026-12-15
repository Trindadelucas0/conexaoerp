/**
 * C??lculo do frete por dist??ncia e tempo (custo real da viagem + margem).
 *
 * Consumo (km/L) e desgaste por km s??o do ve??culo (Configura????es ??? Log??stica ???
 * Tipos de Ve??culos); o resto vem de Configura????es ??? Log??stica ??? Frete.
 *
 *   km da viagem   = dist??ncia ?? 2 (ida e volta) ou ?? 1
 *   horas          = tempo de viagem (rota ou km ?? velocidade m??dia) + carga/descarga
 *   combust??vel    = km ?? consumo do ve??culo ?? pre??o do diesel
 *   desgaste       = km ?? desgaste por km do ve??culo
 *   equipe         = horas ?? (custo/hora do motorista + ajudantes ?? custo/hora do ajudante)
 *   custo          = combust??vel + desgaste + equipe + ped??gio
 *   pre??o do frete = m??ximo(frete m??nimo, custo ?? (1 + margem%))
 *
 * Com mais de um ve??culo (ex.: 2 ?? Caminh??o 3/4 no lugar de 1 Ba??), cada um faz a
 * viagem com a sua equipe: o pre??o de um ve??culo ?? quantidade.
 */

export type PontoMapa = { latitude: number; longitude: number }

export type ConfigFrete = {
  precoDieselLitro: number
  custoMotoristaMensal: number
  custoAjudanteMensal: number
  horasTrabalhoMes: number
  velocidadeMediaKmH: number
  tempoCargaDescargaMin: number
  idaEVolta: boolean
  margemPercentual: number
  freteMinimo: number
  /** De onde os ve??culos saem (loja/dep??sito). */
  origem: (PontoMapa & { descricao: string }) | null
}

export const CONFIG_FRETE_PADRAO: ConfigFrete = {
  precoDieselLitro: 0,
  custoMotoristaMensal: 0,
  custoAjudanteMensal: 0,
  horasTrabalhoMes: 220,
  velocidadeMediaKmH: 40,
  tempoCargaDescargaMin: 30,
  idaEVolta: true,
  margemPercentual: 0,
  freteMinimo: 0,
  origem: null,
}

export type VeiculoFrete = {
  id?: string
  nome: string
  pesoMaximoKg?: number | null
  consumoKmPorLitro?: number | null
  desgastePorKm?: number | null
}

export type EntradaFrete = {
  /** Dist??ncia s?? de ida, em km. */
  distanciaKm: number
  /** Tempo de viagem s?? de ida, em minutos. Vazio = estimado pela velocidade m??dia. */
  tempoViagemMin?: number | null
  ajudantes: number
  pedagio?: number
  /** Quantos ve??culos iguais fazem a entrega (padr??o 1). */
  quantidadeVeiculos?: number
}

export type LinhaFrete = { chave: string; descricao: string; detalhe: string; valor: number }

export type ResultadoFrete = {
  kmTotal: number
  horasTotal: number
  tempoEstimado: boolean
  linhas: LinhaFrete[]
  custo: number
  margem: number
  precoCalculado: number
  aplicouMinimo: boolean
  preco: number
  custoPorKm: number
  quantidadeVeiculos: number
  /** Pre??o de um ve??culo (preco ?? quantidade). */
  precoPorVeiculo: number
}

/** Equipe padr??o de toda viagem de frete: 1 motorista + 1 ajudante. */
export const AJUDANTES_PADRAO = 1

/** Registro do c??lculo salvo no or??amento (e levado ao pedido). */
export type CalculoFreteSalvo = {
  tipoVeiculoId: string
  tipoVeiculoNome: string
  /** Quantos ve??culos desse tipo (ausente = 1). */
  quantidadeVeiculos?: number
  /** Peso do pedido quando o frete foi calculado. */
  pesoTotalKg?: number
  ajudantes: number
  distanciaKm: number
  tempoViagemMin: number
  fonteRota: 'rota' | 'linha_reta'
  valorCalculado: number
  calculadoEm: string
}

const arred = (v: number) => Math.round(v * 100) / 100

export function custoHora(mensal: number, horasMes: number): number {
  return horasMes > 0 ? mensal / horasMes : 0
}

export function formatarHoras(horas: number): string {
  const total = Math.round(horas * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${h}h${m ? String(m).padStart(2, '0') : ''}`
}

function moeda(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function validarConfigFrete(c: ConfigFrete): Record<string, string> {
  const e: Record<string, string> = {}
  const positivo = (v: number) => Number.isFinite(v) && v > 0
  const naoNegativo = (v: number) => Number.isFinite(v) && v >= 0
  if (!positivo(c.precoDieselLitro)) e.precoDieselLitro = 'Informe o pre??o do diesel por litro.'
  if (!naoNegativo(c.custoMotoristaMensal)) e.custoMotoristaMensal = 'Valor inv??lido.'
  if (!naoNegativo(c.custoAjudanteMensal)) e.custoAjudanteMensal = 'Valor inv??lido.'
  if (!positivo(c.horasTrabalhoMes)) e.horasTrabalhoMes = 'Informe as horas de trabalho no m??s.'
  if (!positivo(c.velocidadeMediaKmH)) e.velocidadeMediaKmH = 'Informe a velocidade m??dia.'
  if (!naoNegativo(c.tempoCargaDescargaMin)) e.tempoCargaDescargaMin = 'Valor inv??lido.'
  if (!Number.isFinite(c.margemPercentual) || c.margemPercentual < 0 || c.margemPercentual > 500) {
    e.margemPercentual = 'Margem entre 0% e 500%.'
  }
  if (!naoNegativo(c.freteMinimo)) e.freteMinimo = 'Valor inv??lido.'
  if (c.origem && !pontoValido(c.origem)) e.origem = 'Ponto de sa??da inv??lido.'
  return e
}

/** Ve??culos do mais leve ao mais pesado (peso m??ximo); empate pelo nome. */
export function ordenarVeiculosPorPeso<T extends { nome: string; pesoMaximoKg?: number | null }>(lista: T[]): T[] {
  const peso = (v: T) => (Number.isFinite(Number(v.pesoMaximoKg)) ? Number(v.pesoMaximoKg) : Infinity)
  return [...lista].sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

const capacidade = (v: { pesoMaximoKg?: number | null }) => (Number(v.pesoMaximoKg) > 0 ? Number(v.pesoMaximoKg) : 0)

/** Quantos ve??culos deste tipo s??o precisos para o peso (m??nimo 1; sem peso cadastrado = 1). */
export function quantidadeMinimaVeiculos(v: { pesoMaximoKg?: number | null }, pesoKg: number): number {
  const cap = capacidade(v)
  if (!cap || !(pesoKg > 0)) return 1
  return Math.max(1, Math.ceil(pesoKg / cap))
}

/**
 * Melhor ve??culo para o peso: o mais leve que leva tudo numa viagem s??.
 * Se nenhum leva sozinho, o de maior capacidade, na quantidade necess??ria.
 */
export function sugerirVeiculo<T extends { nome: string; pesoMaximoKg?: number | null }>(
  veiculos: T[],
  pesoKg: number
): { veiculo: T; quantidade: number } | null {
  const comPeso = ordenarVeiculosPorPeso(veiculos.filter((v) => capacidade(v) > 0))
  if (!comPeso.length) return veiculos[0] ? { veiculo: veiculos[0], quantidade: 1 } : null
  const cabe = comPeso.find((v) => capacidade(v) >= pesoKg)
  if (cabe) return { veiculo: cabe, quantidade: 1 }
  const maior = comPeso[comPeso.length - 1]
  return { veiculo: maior, quantidade: quantidadeMinimaVeiculos(maior, pesoKg) }
}

/** Texto do erro quando os ve??culos escolhidos n??o levam o peso do pedido; '' se levam. */
export function faltaCapacidade(v: { nome: string; pesoMaximoKg?: number | null }, quantidade: number, pesoKg: number): string {
  const cap = capacidade(v)
  if (!cap || !(pesoKg > 0)) return ''
  const total = cap * Math.max(1, quantidade)
  if (total >= pesoKg) return ''
  const kg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`
  const minimo = quantidadeMinimaVeiculos(v, pesoKg)
  return `${quantidade} ?? ${v.nome} leva(m) at?? ${kg(total)}, mas o pedido pesa ${kg(pesoKg)}. Use pelo menos ${minimo} ve??culo(s) deste tipo ou escolha um maior.`
}

/** "2 ?? Caminh??o 3/4" ou s?? o nome quando ?? um ve??culo. */
export function descricaoVeiculos(nome: string, quantidade?: number | null): string {
  const n = Math.max(1, Math.floor(Number(quantidade) || 1))
  return n > 1 ? `${n} ?? ${nome}` : nome
}

/** O que falta no ve??culo para calcular o frete. */
export function pendenciaVeiculo(v: VeiculoFrete | null | undefined): string {
  if (!v) return 'Escolha o ve??culo da entrega.'
  if (!(Number(v.consumoKmPorLitro) > 0)) return `Cadastre o consumo (km/L) do ve??culo ${v.nome} em Configura????es ??? Log??stica ??? Tipos de Ve??culos.`
  if (v.desgastePorKm == null || !(Number(v.desgastePorKm) >= 0)) {
    return `Cadastre o desgaste por km do ve??culo ${v.nome} em Configura????es ??? Log??stica ??? Tipos de Ve??culos.`
  }
  return ''
}

export function calcularFrete(c: ConfigFrete, veiculo: VeiculoFrete, entrada: EntradaFrete): ResultadoFrete {
  const consumo = Number(veiculo.consumoKmPorLitro) || 0
  const desgastePorKm = Number(veiculo.desgastePorKm) || 0
  const vezes = c.idaEVolta ? 2 : 1
  const kmTotal = Math.max(0, entrada.distanciaKm) * vezes
  const tempoInformado = entrada.tempoViagemMin != null && entrada.tempoViagemMin > 0
  const horasViagem = tempoInformado
    ? ((entrada.tempoViagemMin as number) / 60) * vezes
    : c.velocidadeMediaKmH > 0
      ? kmTotal / c.velocidadeMediaKmH
      : 0
  const horasTotal = horasViagem + Math.max(0, c.tempoCargaDescargaMin) / 60
  const ajudantes = Math.max(0, Math.floor(entrada.ajudantes))

  const litros = consumo > 0 ? kmTotal / consumo : 0
  const horaMotorista = custoHora(c.custoMotoristaMensal, c.horasTrabalhoMes)
  const horaAjudante = custoHora(c.custoAjudanteMensal, c.horasTrabalhoMes)
  const km = kmTotal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

  const linhas: LinhaFrete[] = [
    {
      chave: 'combustivel',
      descricao: 'Combust??vel',
      detalhe: `${km} km ?? ${consumo.toLocaleString('pt-BR')} km/L = ${litros.toFixed(1).replace('.', ',')} L ?? ${moeda(c.precoDieselLitro)}`,
      valor: arred(litros * c.precoDieselLitro),
    },
    {
      chave: 'desgaste',
      descricao: `Desgaste do ve??culo (${veiculo.nome})`,
      detalhe: `${km} km ?? ${moeda(desgastePorKm)}`,
      valor: arred(kmTotal * desgastePorKm),
    },
    {
      chave: 'motorista',
      descricao: 'Motorista',
      detalhe: `${formatarHoras(horasTotal)} ?? ${moeda(horaMotorista)}/h`,
      valor: arred(horasTotal * horaMotorista),
    },
  ]
  if (ajudantes > 0) {
    linhas.push({
      chave: 'ajudantes',
      descricao: ajudantes > 1 ? `Ajudantes (${ajudantes})` : 'Ajudante',
      detalhe: `${formatarHoras(horasTotal)} ?? ${moeda(horaAjudante)}/h${ajudantes > 1 ? ` ?? ${ajudantes}` : ''}`,
      valor: arred(horasTotal * horaAjudante * ajudantes),
    })
  }
  if (entrada.pedagio && entrada.pedagio > 0) {
    linhas.push({ chave: 'pedagio', descricao: 'Ped??gio', detalhe: 'informado', valor: arred(entrada.pedagio) })
  }

  // Um ve??culo; depois multiplica pela quantidade (cada um faz a viagem com a sua equipe).
  const quantidade = Math.max(1, Math.floor(Number(entrada.quantidadeVeiculos) || 1))
  const custoUm = arred(linhas.reduce((s, l) => s + l.valor, 0))
  const margemUm = arred(custoUm * (c.margemPercentual / 100))
  const precoCalculadoUm = arred(custoUm + margemUm)
  const aplicouMinimo = c.freteMinimo > 0 && precoCalculadoUm < c.freteMinimo
  const precoUm = aplicouMinimo ? c.freteMinimo : precoCalculadoUm
  const vezesQtd = (l: LinhaFrete): LinhaFrete =>
    quantidade > 1 ? { ...l, detalhe: `${l.detalhe} ?? ?? ${quantidade} ve??culos`, valor: arred(l.valor * quantidade) } : l
  return {
    kmTotal,
    horasTotal,
    tempoEstimado: !tempoInformado,
    linhas: linhas.map(vezesQtd),
    custo: arred(custoUm * quantidade),
    margem: arred(margemUm * quantidade),
    precoCalculado: arred(precoCalculadoUm * quantidade),
    aplicouMinimo,
    preco: arred(precoUm * quantidade),
    custoPorKm: kmTotal > 0 ? arred(custoUm / kmTotal) : 0,
    quantidadeVeiculos: quantidade,
    precoPorVeiculo: precoUm,
  }
}

// ????????? Geografia ?????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

export function pontoValido(p: Partial<PontoMapa> | null | undefined): p is PontoMapa {
  return (
    !!p &&
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude) &&
    Math.abs(p.latitude as number) <= 90 &&
    Math.abs(p.longitude as number) <= 180
  )
}

/** Dist??ncia em linha reta (km) entre dois pontos. */
export function distanciaLinhaRetaKm(a: PontoMapa, b: PontoMapa): number {
  const raio = 6371
  const rad = (g: number) => (g * Math.PI) / 180
  const dLat = rad(b.latitude - a.latitude)
  const dLng = rad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * raio * Math.asin(Math.sqrt(h))
}

/**
 * L?? coordenadas coladas do Google Maps ("-15.8254984, -48.0308011") e varia????es:
 * "lat lng", "lat; lng", v??rgula decimal com ponto-e-v??rgula ("-15,82; -48,03").
 */
export function interpretarCoordenadas(texto: string): PontoMapa | null {
  const t = String(texto ?? '')
    .replace(/[()??]/g, ' ')
    .trim()
  if (!t) return null
  let partes: string[]
  if (t.includes(';')) {
    partes = t.split(';').map((p) => p.trim().replace(',', '.'))
  } else if (t.includes('.')) {
    partes = t.split(/[\s,]+/).filter(Boolean)
  } else {
    // Sem ponto decimal: "-15,82, -48,03" (v??rgula decimal separada por ", ") ou inteiros.
    partes = t.split(/,\s+|\s+/).map((p) => p.trim().replace(',', '.')).filter(Boolean)
  }
  if (partes.length !== 2) return null
  const ponto = { latitude: Number(partes[0]), longitude: Number(partes[1]) }
  return pontoValido(ponto) ? ponto : null
}

/** Estrada costuma ser ~30% mais longa que a linha reta (usado quando a rota n??o responde). */
export const FATOR_ESTRADA = 1.3

export function linkGoogleMaps(p: PontoMapa): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`
}

export function linkWaze(p: PontoMapa): string {
  return `https://waze.com/ul?ll=${p.latitude},${p.longitude}&navigate=yes`
}
