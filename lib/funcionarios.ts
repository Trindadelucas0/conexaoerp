/**
 * Regras do cadastro de funcion??rios (puras, usadas pela tela e testadas).
 * O funcion??rio ?? uma pessoa f??sica: o CPF ?? compartilhado com clientes,
 * fornecedores e transportadoras (ver /funcionarios/por-documento).
 */
import { mascaraCpf, normalizarCpf, validarCpf } from './documentos'
import { validarSenhaNova, type AcessoPessoa } from './acessos'

export type TipoDesligamento = 'indenizado' | 'trabalhado'

export const TIPOS_DESLIGAMENTO: readonly { valor: TipoDesligamento; rotulo: string; dica: string }[] = [
  { valor: 'indenizado', rotulo: 'Indenizado', dica: 'Aviso pr??vio pago, sem cumprir os dias' },
  { valor: 'trabalhado', rotulo: 'Trabalhado', dica: 'Aviso pr??vio cumprido trabalhando' },
]

/** Modelos comuns de contrato de experi??ncia (m??ximo legal: 90 dias, uma prorroga????o). */
export const CONTRATOS_EXPERIENCIA_SUGERIDOS = ['30/60', '45/45', '90'] as const

export const LIMITE_EXPERIENCIA_DIAS = 90

export type Funcionario = {
  id: string
  tipo?: 'PF'
  cpf: string
  nome: string
  /** Cargo cadastrado em Pessoas ??? Cargos (o nome fica copiado em `cargo`). */
  cargoId?: string | null
  cargo: string
  /** Jornada cadastrada em Pessoas ??? Jornadas (o nome fica copiado em `escalaTrabalho`). */
  jornadaId?: string | null
  empresaIds: string[]
  dataAdmissao: string
  contratoExperiencia: string | null
  /** Formato antigo: n??o ?? mais usado. O sal??rio vem da regra de sal??rio do cargo (Pessoas ??? Sal??rios). */
  salario?: number | null
  escalaTrabalho: string | null
  dataDesligamento: string | null
  tipoDesligamento: TipoDesligamento | null
  ativo?: boolean
  /** Externo: tem acesso ao sistema mas n??o ?? funcion??rio (contador, s??cio, suporte). */
  externo?: boolean
  email?: string | null
  /** O funcion??rio ?? o usu??rio: login pelo CPF, acesso do cargo + extras. */
  acesso?: AcessoPessoa | null
}

export type FormFuncionario = {
  externo: boolean
  cpf: string
  nome: string
  email: string
  cargoId: string
  jornadaId: string
  empresaIds: string[]
  dataAdmissao: string
  contratoExperiencia: string
  dataDesligamento: string
  tipoDesligamento: TipoDesligamento | ''
  acessoHabilitado: boolean
  paginasExtras: string[]
  permissoesExtras: string[]
  /** Extras gravados pela tela de libera????es detalhadas (lib/liberacoes). */
  acessoDetalhado: boolean
  /** J?? existe senha gravada (o hash nunca vem para a tela). */
  temSenha: boolean
  senhaNova: string
}

export const FORM_FUNCIONARIO_VAZIO: FormFuncionario = {
  externo: false,
  cpf: '',
  nome: '',
  email: '',
  cargoId: '',
  jornadaId: '',
  empresaIds: [],
  dataAdmissao: '',
  contratoExperiencia: '',
  dataDesligamento: '',
  tipoDesligamento: '',
  acessoHabilitado: false,
  paginasExtras: [],
  permissoesExtras: [],
  acessoDetalhado: false,
  temSenha: false,
  senhaNova: '',
}

export type ErrosFuncionario = Partial<Record<keyof FormFuncionario, string>>

// ????????? Contrato de experi??ncia ????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

/** "30/60" ??? [30, 60]; aceita tamb??m "45+45", "45 45" ou s?? "90". */
export function interpretarContratoExperiencia(texto: string): {
  periodos: number[]
  total: number
  erro: string
} {
  const limpo = texto.trim()
  if (!limpo) return { periodos: [], total: 0, erro: '' }
  const partes = limpo.split(/\s*[/+x\s]\s*/i).filter(Boolean)
  if (partes.some((p) => !/^\d+$/.test(p))) {
    return { periodos: [], total: 0, erro: 'Use dias separados por barra, ex.: 30/60 ou 45/45.' }
  }
  const periodos = partes.map(Number)
  if (periodos.some((p) => p <= 0)) {
    return { periodos, total: 0, erro: 'Cada per??odo precisa ter pelo menos 1 dia.' }
  }
  if (periodos.length > 2) {
    return { periodos, total: 0, erro: 'O contrato de experi??ncia tem no m??ximo 2 per??odos (uma prorroga????o).' }
  }
  const total = periodos.reduce((s, p) => s + p, 0)
  if (total > LIMITE_EXPERIENCIA_DIAS) {
    return { periodos, total, erro: `A experi??ncia soma ${total} dias; o m??ximo ?? ${LIMITE_EXPERIENCIA_DIAS}.` }
  }
  return { periodos, total, erro: '' }
}

export function normalizarContratoExperiencia(texto: string): string {
  const { periodos, erro } = interpretarContratoExperiencia(texto)
  return erro || !periodos.length ? texto.trim() : periodos.join('/')
}

// ????????? Sal??rio ???????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

/** "2.500,50" / "2500,5" / "R$ 2.500" ??? 2500.5; vazio ??? null; inv??lido ??? NaN. */
export function interpretarSalario(texto: string): number | null {
  const limpo = texto.replace(/R\$\s*/i, '').replace(/\s/g, '')
  if (!limpo) return null
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(limpo)) return NaN
  return Number(limpo.replace(/\./g, '').replace(',', '.'))
}

export function formatarSalario(valor: number | null | undefined): string {
  if (valor == null || Number.isNaN(valor)) return ''
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ????????? Datas e situa????o ????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

function somarDias(dataIso: string, dias: number): string {
  const [a, m, d] = dataIso.split('-').map(Number)
  const data = new Date(Date.UTC(a, m - 1, d + dias))
  return data.toISOString().slice(0, 10)
}

/** ??ltimo dia da experi??ncia (admiss??o conta como dia 1). */
export function fimDaExperiencia(dataAdmissao: string, contrato: string | null | undefined): string | null {
  if (!dataAdmissao || !contrato) return null
  const { total, erro } = interpretarContratoExperiencia(contrato)
  if (erro || !total) return null
  return somarDias(dataAdmissao, total - 1)
}

export type SituacaoFuncionario = 'ativo' | 'experiencia' | 'desligado'

export function situacaoFuncionario(
  f: Pick<Funcionario, 'dataAdmissao' | 'contratoExperiencia' | 'dataDesligamento'>,
  hojeIso: string
): SituacaoFuncionario {
  if (f.dataDesligamento && f.dataDesligamento <= hojeIso) return 'desligado'
  const fim = fimDaExperiencia(f.dataAdmissao, f.contratoExperiencia)
  if (fim && hojeIso <= fim) return 'experiencia'
  return 'ativo'
}

export const ROTULOS_SITUACAO: Record<SituacaoFuncionario, string> = {
  ativo: 'Ativo',
  experiencia: 'Em experi??ncia',
  desligado: 'Desligado',
}

// ????????? Valida????o e convers??o ?????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????

export function validarFormFuncionario(form: FormFuncionario): ErrosFuncionario {
  const erros: ErrosFuncionario = {}
  const cpf = normalizarCpf(form.cpf)
  if (!cpf) erros.cpf = 'Informe o CPF.'
  else if (cpf.length !== 11 || !validarCpf(cpf)) erros.cpf = 'CPF inv??lido ??? verifique os d??gitos.'
  if (!form.nome.trim()) erros.nome = 'Informe o nome.'
  if (!form.empresaIds.length) erros.empresaIds = 'Selecione pelo menos uma empresa.'

  // Acesso ao sistema: login pelo CPF (validado acima) + senha.
  const erroSenha = validarSenhaNova(form.senhaNova)
  if (erroSenha) erros.senhaNova = erroSenha
  else if (form.acessoHabilitado && !form.temSenha && !form.senhaNova) erros.senhaNova = 'Defina a senha de acesso.'

  // Externo (contador, s??cio, suporte) n??o tem contrato de trabalho.
  if (form.externo) {
    if (form.acessoHabilitado && !form.cargoId && !form.paginasExtras.length) {
      erros.paginasExtras = 'Escolha um cargo ou marque as telas que esta pessoa pode abrir.'
    }
    return erros
  }

  if (!form.cargoId) erros.cargoId = 'Escolha o cargo.'
  if (!form.dataAdmissao) erros.dataAdmissao = 'Informe a data de admiss??o.'

  const contrato = interpretarContratoExperiencia(form.contratoExperiencia)
  if (contrato.erro) erros.contratoExperiencia = contrato.erro

  if (form.dataDesligamento) {
    if (form.dataAdmissao && form.dataDesligamento < form.dataAdmissao) {
      erros.dataDesligamento = 'O desligamento n??o pode ser antes da admiss??o.'
    }
    if (!form.tipoDesligamento) erros.tipoDesligamento = 'Escolha o tipo do desligamento.'
  } else if (form.tipoDesligamento) {
    erros.dataDesligamento = 'Informe a data do desligamento.'
  }
  return erros
}

export function funcionarioParaForm(f: Partial<Funcionario>): FormFuncionario {
  return {
    externo: !!f.externo,
    cpf: f.cpf ? mascaraCpf(f.cpf) : '',
    nome: f.nome ?? '',
    email: f.email ?? '',
    acessoHabilitado: !!f.acesso?.habilitado,
    paginasExtras: [...(f.acesso?.paginasExtras ?? [])],
    permissoesExtras: [...(f.acesso?.permissoesExtras ?? [])],
    acessoDetalhado: !!f.acesso?.detalhado,
    temSenha: !!f.acesso?.temSenha,
    senhaNova: '',
    cargoId: f.cargoId ?? '',
    jornadaId: f.jornadaId ?? '',
    empresaIds: Array.isArray(f.empresaIds) ? [...f.empresaIds] : [],
    dataAdmissao: f.dataAdmissao ?? '',
    contratoExperiencia: f.contratoExperiencia ?? '',
    dataDesligamento: f.dataDesligamento ?? '',
    tipoDesligamento: f.tipoDesligamento ?? '',
  }
}

/**
 * Corpo enviado ?? API (CPF s?? com d??gitos).
 * `nomes` traz o nome do cargo e da jornada escolhidos, copiados para exibi????o.
 */
export function formParaCorpoFuncionario(
  form: FormFuncionario,
  nomes: { cargo?: string; jornada?: string } = {}
) {
  const externo = form.externo
  return {
    tipo: 'PF' as const,
    externo,
    cpf: normalizarCpf(form.cpf),
    nome: form.nome.trim(),
    email: form.email.trim() || null,
    cargoId: form.cargoId || null,
    cargo: nomes.cargo ?? '',
    jornadaId: externo ? null : form.jornadaId || null,
    escalaTrabalho: externo ? null : nomes.jornada || null,
    empresaIds: form.empresaIds,
    dataAdmissao: externo ? '' : form.dataAdmissao,
    contratoExperiencia: externo ? null : normalizarContratoExperiencia(form.contratoExperiencia) || null,
    // Sem sal??rio por pessoa: limpa o valor antigo; vale a regra de sal??rio do cargo (Pessoas ??? Sal??rios).
    salario: null,
    dataDesligamento: externo ? null : form.dataDesligamento || null,
    tipoDesligamento: !externo && form.dataDesligamento && form.tipoDesligamento ? form.tipoDesligamento : null,
    acesso: {
      habilitado: form.acessoHabilitado,
      paginasExtras: form.paginasExtras,
      permissoesExtras: form.permissoesExtras,
      detalhado: form.acessoDetalhado,
    },
    // S?? vai quando digitada; a API grava o hash e nunca devolve a senha.
    ...(form.senhaNova ? { senhaNova: form.senhaNova } : {}),
  }
}
