/**
 * Vida do cliente (Vendas) e Vida do fornecedor (Compras): tudo de uma pessoa em um lugar s??.
 * O servidor monta as se????es j?? prontas; a tela ?? a mesma para os dois.
 */

export type TipoDeColuna = 'texto' | 'numero' | 'moeda' | 'data'

export type ColunaDaVida = { chave: string; rotulo: string; tipo: TipoDeColuna }

export type TabelaDaVida = {
  colunas: ColunaDaVida[]
  linhas: LinhaDaVida[]
}

export type LinhaDaVida = {
  id: string
  valores: Record<string, string | number | null>
  /** Itens da linha (ex.: itens do pedido), abertos pelo bot??o "Ver itens". */
  itens?: TabelaDaVida
}

export type SecaoDaVida = TabelaDaVida & {
  id: string
  rotulo: string
  /** Texto quando n??o h?? linhas. */
  vazio: string
}

export type IndicadorDaVida = { rotulo: string; valor: number | string | null; tipo: TipoDeColuna; detalhe?: string; tom?: 'bom' | 'ruim' | 'alerta' }

export type PessoaDaVida = {
  id: string
  nome: string
  documento: string | null
  /** Linhas de cadastro j?? escritas (cidade, telefone, e-mail???). */
  dados: string[]
  ativo: boolean
}

export type VidaDaPessoa = {
  pessoa: PessoaDaVida
  indicadores: IndicadorDaVida[]
  secoes: SecaoDaVida[]
}

export type PessoaNaBusca = {
  id: string
  nome: string
  documento: string | null
  cidade: string | null
  /** Total comprado (cliente) ou fornecido (fornecedor). */
  total: number
  /** Pedidos de venda (cliente) ou pedidos de compra e entradas (fornecedor). */
  movimentos: number
  ultimaData: string | null
}

export const soDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '')
