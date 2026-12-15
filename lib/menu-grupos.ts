import type { LucideIcon } from 'lucide-react'
import {
  Briefcase,
  Bus,
  Calculator,
  CalendarClock,
  CalendarDays,
  FilePen,
  Clock,
  Plane,
  Receipt,
  TrendingUp,
  UserPlus,
  Wallet,
  Banknote,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  Bell,
  Building2,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Factory,
  FileInput,
  FileText,
  BadgePercent,
  Boxes,
  IdCard,
  MapPin,
  MonitorSmartphone,
  Package,
  PackageCheck,
  ScrollText,
  SearchCheck,
  Settings,
  Shield,
  ShoppingCart,
  Truck,
  Undo2,
  UserCheck,
  UserCog,
  Users,
  Warehouse,
  Gauge,
  Smartphone,
} from 'lucide-react'
import { TELAS_DO_COLETOR } from '@/lib/funcoes-logistica'
import type { PaginaDoSistema } from '@/types/sessao'

export type GrupoDoMenu = {
  id: string
  rotulo: string
  chaves: readonly string[]
}

export const GRUPOS_DO_MENU: readonly GrupoDoMenu[] = [
  {
    id: 'cadastros',
    rotulo: 'Cadastros',
    chaves: [
      'clientes',
      'clientes-aprovacao',
      'fornecedores',
      'transportadoras',
      'funcionarios',
      'produtos',
      'cadastros',
    ],
  },
  {
    id: 'vendas',
    rotulo: 'Vendas',
    chaves: ['orcamentos', 'pedidos-venda', 'devolucoes-venda', 'receber-pagamento', 'vida-cliente'],
  },
  {
    id: 'notas-fiscais',
    rotulo: 'Notas Fiscais',
    chaves: ['emissao-fiscal', 'emissao-nf', 'apuracao-fiscal', 'apuracao-impostos', 'nota-fiscal-manual', 'nota-manual'],
  },
  {
    id: 'compras',
    rotulo: 'Compras',
    chaves: ['sugestao-compras', 'pedidos-compra', 'entrada-notas', 'auditoria-entradas', 'vida-fornecedor'],
  },
  {
    id: 'logistica',
    rotulo: 'Log??stica',
    chaves: [
      'minha-missao',
      'separacao-missao',
      'contagens',
      'estoque',
      'enderecos-wms',
      'saldos-endereco',
      'requisicoes',
      'separacao',
      'indicadores-separacao',
      'separacao-indicadores',
      'separacao-conferencia',
      'entregas',
      'totem-retirada',
      'confirmar-devolucao',
    ],
  },
  {
    id: 'financeiro',
    rotulo: 'Financeiro',
    chaves: [
      'contas-a-pagar',
      'contas-a-receber',
      'fluxo-de-caixa',
      'conciliacao-bancaria',
      'movimentacoes-financeiras',
      'extratos-bancarios',
    ],
  },
  {
    id: 'relatorios',
    rotulo: 'Relat??rios',
    chaves: ['dashboard', 'relatorio-vendas', 'relatorio-dre', 'comissao-vendas', 'relatorio-comissao', 'relatorio-estoque'],
  },
  {
    id: 'pessoas',
    rotulo: 'Pessoas',
    chaves: [
      'jornadas',
      'feriados',
      'cargos',
      'controle-ponto',
      'contratacao',
      'salarios',
      'salarios-rh',
      'vale-transporte',
      'contra-cheques',
      'contracheques-rh',
      'desempenho',
      'ferias',
    ],
  },
]

/**
 * Telas que abrem por dentro de outra (por uma aba ou bot??o na tela principal): saem do menu
 * quando a pessoa tamb??m tem a tela principal. Quem s?? tem a tela de dentro continua vendo-a.
 */
export const TELA_PRINCIPAL_DE: Readonly<Record<string, string>> = {
  'enderecos-wms': 'saldos-endereco',
  'indicadores-separacao': 'separacao',
  'separacao-indicadores': 'separacao',
}

/**
 * Telas que continuam existindo (abrem por link de outra tela) mas n??o t??m item no menu.
 * Guardar mercadorias: a guarda chega ao operador pela Minha miss??o; a lista ?? s?? um filtro de Requisi????es.
 */
export const TELAS_FORA_DO_MENU: readonly string[] = ['guardar-mercadorias', 'separacao-conferencia', 'aprovacoes-pendentes']

/** Item do menu que n??o ?? uma tela do cargo: aparece para quem tem alguma tela do coletor. */
export const PAGINA_MINHA_MISSAO: PaginaDoSistema = { chave: 'minha-missao', caminho: '/separacao/missao', rotulo: 'Minha miss??o' }

const CHAVES_AVULSAS = [
  'pendencias',
  'configuracoes',
  'auditoria',
] as const

const ICONES_POR_CHAVE: Record<string, LucideIcon> = {
  cadastros: Building2,
  clientes: Users,
  fornecedores: Factory,
  transportadoras: Truck,
  funcionarios: IdCard,
  produtos: Package,
  orcamentos: FileText,
  'pedidos-venda': ShoppingCart,
  'devolucoes-venda': Undo2,
  'vida-cliente': UserCheck,
  'vida-fornecedor': Factory,
  'confirmar-devolucao': PackageCheck,
  'emissao-nf': FileText,
  'emissao-fiscal': FileText,
  'apuracao-impostos': Calculator,
  'apuracao-fiscal': Calculator,
  'nota-manual': FilePen,
  'nota-fiscal-manual': FilePen,
  'receber-pagamento': HandCoins,
  'pedidos-compra': ShoppingCart,
  'sugestao-compras': Lightbulb,
  dashboard: LayoutDashboard,
  'relatorio-dre': FileText,
  'relatorio-comissao': BadgePercent,
  'comissao-vendas': BadgePercent,
  'relatorio-vendas': TrendingUp,
  'relatorio-estoque': Boxes,
  'entrada-notas': FileInput,
  contagens: ClipboardCheck,
  'auditoria-entradas': SearchCheck,
  estoque: Warehouse,
  'enderecos-wms': MapPin,
  'saldos-endereco': Boxes,
  requisicoes: ClipboardList,
  'minha-missao': Smartphone,
  'separacao-missao': Smartphone,
  separacao: PackageCheck,
  'indicadores-separacao': Gauge,
  'separacao-indicadores': Gauge,
  'separacao-conferencia': PackageCheck,
  entregas: Truck,
  'totem-retirada': MonitorSmartphone,
  'contas-a-pagar': Banknote,
  'contas-a-receber': CircleDollarSign,
  contas: Landmark,
  'fluxo-de-caixa': CircleDollarSign,
  'conciliacao-bancaria': Landmark,
  'movimentacoes-financeiras': ScrollText,
  'extratos-bancarios': FileText,
  jornadas: CalendarClock,
  feriados: CalendarDays,
  cargos: Briefcase,
  'controle-ponto': Clock,
  contratacao: UserPlus,
  salarios: Wallet,
  'salarios-rh': Wallet,
  'vale-transporte': Bus,
  'contra-cheques': Receipt,
  'contracheques-rh': Receipt,
  desempenho: TrendingUp,
  ferias: Plane,
  pendencias: Bell,
  configuracoes: Settings,
  usuarios: UserCog,
  papeis: Shield,
  auditoria: ScrollText,
  'clientes-aprovacao': UserCheck,
}

export type ItemMontadoDoMenu = {
  tipo: 'item'
  pagina: PaginaDoSistema
}

export type GrupoMontadoDoMenu = {
  tipo: 'grupo'
  id: string
  rotulo: string
  filhos: PaginaDoSistema[]
}

export type EntradaDoMenu = ItemMontadoDoMenu | GrupoMontadoDoMenu

export function iconeDaPagina(chave: string): LucideIcon {
  return ICONES_POR_CHAVE[chave] ?? Package
}

export function paginaEstaAtiva(caminhoAtual: string, pagina: PaginaDoSistema): boolean {
  const caminhoBase = pagina.caminho.split('?')[0]
  if (pagina.chave === 'configuracoes') {
    return caminhoAtual === '/configuracoes' || caminhoAtual.startsWith('/configuracoes/')
  }
  // O cadastro de endere??os abre por dentro de Saldo por endere??o.
  if (pagina.chave === 'saldos-endereco' && (caminhoAtual === '/enderecos-wms' || caminhoAtual.startsWith('/enderecos-wms/'))) return true
  // Minha miss??o tem item pr??prio: n??o acende tamb??m a Separa????o de pedidos.
  if (pagina.chave === 'separacao' && (caminhoAtual === PAGINA_MINHA_MISSAO.caminho || caminhoAtual.startsWith(`${PAGINA_MINHA_MISSAO.caminho}/`))) return false
  if (caminhoAtual === caminhoBase) return true
  if (caminhoBase !== '/' && caminhoAtual.startsWith(`${caminhoBase}/`)) return true
  return false
}

export function montarEntradasDoMenu(paginas: PaginaDoSistema[]): EntradaDoMenu[] {
  const porChave = new Map(paginas.map((pagina) => [pagina.chave, pagina]))
  if (porChave.has('contas') && !porChave.has('configuracoes')) {
    porChave.set('configuracoes', {
      chave: 'configuracoes',
      caminho: '/configuracoes?aba=financeiro&secao=contas',
      rotulo: 'Configura????es',
    })
  }
  if (!porChave.has('separacao-missao') && TELAS_DO_COLETOR.some((tela) => porChave.has(tela))) {
    porChave.set(PAGINA_MINHA_MISSAO.chave, PAGINA_MINHA_MISSAO)
  }
  const usadas = new Set<string>(['contas', ...TELAS_FORA_DO_MENU])
  const entradas: EntradaDoMenu[] = []

  for (const grupo of GRUPOS_DO_MENU) {
    const filhos = grupo.chaves
      .filter((chave) => {
        if (usadas.has(chave)) return false
        const principal = TELA_PRINCIPAL_DE[chave]
        if (!principal || !porChave.has(chave) || !porChave.has(principal)) return true
        usadas.add(chave)
        return false
      })
      .map((chave) => porChave.get(chave))
      .filter((pagina): pagina is PaginaDoSistema => Boolean(pagina))
    if (filhos.length === 0) continue
    for (const filho of filhos) usadas.add(filho.chave)
    entradas.push({ tipo: 'grupo', id: grupo.id, rotulo: grupo.rotulo, filhos })
  }

  for (const chave of CHAVES_AVULSAS) {
    const pagina = porChave.get(chave)
    if (!pagina || usadas.has(chave)) continue
    usadas.add(chave)
    entradas.push({ tipo: 'item', pagina })
  }

  for (const pagina of paginas) {
    if (usadas.has(pagina.chave)) continue
    entradas.push({ tipo: 'item', pagina })
  }

  return entradas
}
