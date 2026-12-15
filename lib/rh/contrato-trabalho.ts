/**
 * Contrato individual de trabalho (CLT), montado com os dados da contrata????o e enviado
 * para assinatura na ZapSign (markdown_text). Modelo padr??o: deve ser revisado pelo
 * jur??dico/contador da empresa antes de usar de verdade.
 */
import { interpretarContratoExperiencia } from '../funcionarios'
import { formatarMoeda } from './folha'

export type DadosContratoTrabalho = {
  empresa: { razao: string; cnpj: string; endereco: string; cidade: string; estado: string }
  colaborador: {
    nome: string
    cpf: string
    rg?: string
    pis?: string
    nacionalidade?: string
    estadoCivil?: string
    endereco: string
  }
  cargo: { nome: string; cbo?: string }
  /** Sal??rio mensal. */
  salario: number | null
  /** Resumo da jornada (dias, hor??rios, horas por dia e por semana). */
  /** compensacao: banco de horas ou hora extra (da jornada). */
  jornada: { nome: string; resumo: string; compensacao?: 'hora_extra' | 'banco_horas' | '' }
  dataAdmissao: string
  /** Ex.: "45/45". Vazio = prazo indeterminado desde o in??cio. */
  contratoExperiencia: string
  /** Data da emiss??o (AAAA-MM-DD). */
  hoje: string
}

const ESTADO_CIVIL: Record<string, string> = {
  solteiro: 'solteiro(a)',
  casado: 'casado(a)',
  divorciado: 'divorciado(a)',
  separado: 'separado(a)',
  viuvo: 'vi??vo(a)',
}

export function dataPorExtenso(iso: string): string {
  const meses = ['janeiro', 'fevereiro', 'mar??o', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  if (!a || !m || !d) return iso
  return `${d} de ${meses[m - 1]} de ${a}`
}

const dataBr = (iso: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '')

function mascaraCpf(v: string) {
  const d = String(v ?? '').replace(/\D/g, '')
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : v
}

function mascaraCnpj(v: string) {
  const d = String(v ?? '').replace(/\D/g, '')
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : v
}

/** O que falta para gerar o contrato. Vazio = pode gerar. */
export function pendenciasContrato(d: DadosContratoTrabalho): string[] {
  const p: string[] = []
  if (!d.empresa.razao.trim() || !d.empresa.cnpj.replace(/\D/g, '')) p.push('dados da empresa (raz??o social e CNPJ)')
  if (!d.colaborador.nome.trim() || d.colaborador.cpf.replace(/\D/g, '').length !== 11) p.push('nome e CPF do colaborador')
  if (!d.cargo.nome.trim()) p.push('cargo')
  if (!(Number(d.salario) > 0)) p.push('sal??rio (defina na contrata????o ou numa regra de sal??rio do cargo)')
  if (!d.jornada.resumo.trim()) p.push('jornada')
  if (!d.dataAdmissao) p.push('data de admiss??o')
  return p
}

/** Texto do contrato em Markdown. */
export function montarContratoTrabalho(d: DadosContratoTrabalho): string {
  const exp = interpretarContratoExperiencia(d.contratoExperiencia || '')
  const periodos = exp.erro ? [] : exp.periodos
  const c = d.colaborador
  const qualificacao = [
    c.nacionalidade ? c.nacionalidade.toLowerCase() : 'brasileiro(a)',
    c.estadoCivil ? ESTADO_CIVIL[c.estadoCivil] ?? c.estadoCivil : '',
    `inscrito(a) no CPF sob o n?? ${mascaraCpf(c.cpf)}`,
    c.rg ? `portador(a) do RG n?? ${c.rg}` : '',
    c.pis ? `PIS/PASEP n?? ${c.pis}` : '',
    c.endereco ? `residente em ${c.endereco}` : '',
  ]
    .filter(Boolean)
    .join(', ')

  const clausulaPrazo = periodos.length
    ? `O presente contrato ?? celebrado **a t??tulo de experi??ncia**, pelo prazo de **${periodos[0]} dias**, com in??cio em ${dataBr(d.dataAdmissao)}` +
      (periodos.length > 1
        ? `, podendo ser prorrogado uma ??nica vez por mais **${periodos[1]} dias**, sem ultrapassar o total de 90 dias (arts. 445, par??grafo ??nico, e 451 da CLT).`
        : `, sem ultrapassar o limite de 90 dias (art. 445, par??grafo ??nico, da CLT).`) +
      ' Encerrado o per??odo de experi??ncia sem manifesta????o em contr??rio de qualquer das partes, o contrato passa a vigorar por **prazo indeterminado**.'
    : `O presente contrato vigora por **prazo indeterminado**, com in??cio em ${dataBr(d.dataAdmissao)}.`

  const cbo = d.cargo.cbo ? ` (CBO ${d.cargo.cbo})` : ''
  const endEmpresa = [d.empresa.endereco, d.empresa.cidade && d.empresa.estado ? `${d.empresa.cidade}/${d.empresa.estado}` : d.empresa.cidade].filter(Boolean).join(', ')

  return [
    '# CONTRATO INDIVIDUAL DE TRABALHO',
    '',
    `**EMPREGADORA:** ${d.empresa.razao}, inscrita no CNPJ sob o n?? ${mascaraCnpj(d.empresa.cnpj)}${endEmpresa ? `, com sede em ${endEmpresa}` : ''}.`,
    '',
    `**EMPREGADO(A):** ${c.nome}, ${qualificacao}.`,
    '',
    'As partes acima identificadas celebram o presente Contrato Individual de Trabalho, regido pela Consolida????o das Leis do Trabalho (CLT) e pelas cl??usulas a seguir.',
    '',
    '## Cl??usula 1?? ??? Fun????o',
    `O(A) EMPREGADO(A) ?? admitido(a) para exercer a fun????o de **${d.cargo.nome}**${cbo}, comprometendo-se a executar as atividades inerentes ao cargo e outras compat??veis com a sua condi????o pessoal, conforme orienta????o da EMPREGADORA.`,
    '',
    '## Cl??usula 2?? ??? Remunera????o',
    `O(A) EMPREGADO(A) receber?? o sal??rio mensal de **${formatarMoeda(d.salario)}**, pago at?? o 5?? (quinto) dia ??til do m??s seguinte ao trabalhado (art. 459, ?? 1??, da CLT), com os descontos previstos em lei.`,
    '',
    '## Cl??usula 3?? ??? Jornada de trabalho',
    `A jornada de trabalho ser?? a **${d.jornada.nome}**: ${d.jornada.resumo}, com intervalo para repouso e alimenta????o conforme a lei. ` +
      (d.jornada.compensacao === 'banco_horas'
        ? 'As horas trabalhadas al??m da jornada, e as n??o trabalhadas, ser??o lan??adas em **banco de horas** e compensadas com folgas no prazo m??ximo de 6 (seis) meses, nos termos do art. 59, ?? 5??, da CLT; as horas n??o compensadas nesse prazo ser??o pagas como extras. '
        : 'As horas trabalhadas al??m da jornada ser??o pagas como **horas extras**, com o adicional m??nimo de 50% (art. 7??, XVI, da Constitui????o Federal). ') +
      'O registro de ponto ?? obrigat??rio.',
    '',
    '## Cl??usula 4?? ??? Prazo',
    clausulaPrazo,
    '',
    '## Cl??usula 5?? ??? Local de trabalho',
    `O trabalho ser?? prestado no estabelecimento da EMPREGADORA${endEmpresa ? ` (${endEmpresa})` : ''}, podendo haver transfer??ncia nos termos do art. 469 da CLT.`,
    '',
    '## Cl??usula 6?? ??? Descontos',
    'Em caso de dano causado pelo(a) EMPREGADO(A), fica a EMPREGADORA autorizada a efetuar o desconto correspondente, nos termos do art. 462, ?? 1??, da CLT.',
    '',
    '## Cl??usula 7?? ??? Normas internas',
    'O(A) EMPREGADO(A) obriga-se a cumprir o regulamento interno, as normas de seguran??a e sa??de do trabalho e as orienta????es da EMPREGADORA.',
    '',
    '## Cl??usula 8?? ??? Prote????o de dados',
    'O(A) EMPREGADO(A) est?? ciente de que seus dados pessoais ser??o tratados pela EMPREGADORA para a execu????o deste contrato e o cumprimento de obriga????es legais (Lei n?? 13.709/2018 ??? LGPD), inclusive envio ao eSocial.',
    '',
    '## Cl??usula 9?? ??? Foro',
    `Fica eleito o foro da Justi??a do Trabalho${d.empresa.cidade ? ` de ${d.empresa.cidade}/${d.empresa.estado}` : ''} para dirimir quest??es oriundas deste contrato.`,
    '',
    'E, por estarem de acordo, as partes assinam eletronicamente o presente contrato.',
    '',
    `${d.empresa.cidade || 'Local'}, ${dataPorExtenso(d.hoje)}.`,
  ].join('\n')
}
