export const documentosAdmissao: Record<string, string> = {
  rg: 'RG', cpf: 'CPF', ctps: 'Carteira de Trabalho (CTPS)', titulo: 'T??tulo de eleitor',
  certidao: 'Certid??o de nascimento ou casamento', divorcio: 'Certid??o de div??rcio',
  certidao_filhos: 'Certid??o de nascimento dos filhos', cpf_dependentes: 'CPF dos dependentes',
  escolaridade_filhos: 'Comprovante de escolaridade dos filhos',
  vacinacao_filhos: 'Cart??o de vacina????o dos filhos',
  residencia: 'Comprovante de resid??ncia', escolaridade: 'Comprovante de escolaridade',
  aso: 'Exame admissional (ASO)', foto: 'Foto 3??4',
}

export const estadosCivis = [
  { value: 'solteiro', label: 'Solteiro(a)' }, { value: 'casado', label: 'Casado(a)' },
  { value: 'divorciado', label: 'Divorciado(a)' }, { value: 'separado', label: 'Separado(a)' },
  { value: 'viuvo', label: 'Vi??vo(a)' },
]

export const escolaridades = [
  'Analfabeto', 'At?? o 5?? ano incompleto', '5?? ano completo', 'Do 6?? ao 9?? ano incompleto', 'Fundamental completo',
  'M??dio incompleto', 'M??dio completo', 'Superior incompleto', 'Superior completo', 'P??s-gradua????o', 'Mestrado', 'Doutorado',
].map((label, i) => ({ value: String(i + 1).padStart(2, '0'), label }))

export function dataAdmissaoBr(iso: string | null | undefined) {
  return iso?.slice(0, 10).split('-').reverse().join('/') ?? '???'
}
