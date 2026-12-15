'use client'

import { usePathname } from 'next/navigation'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SeletorDeEmpresa } from '@/components/layout/seletor-de-empresa'
import { AlternadorDeTema } from '@/components/layout/alternador-de-tema'
import { SinoPendencias } from '@/components/pendencias/sino-pendencias'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { ResumoDoPerfil } from '@/components/layout/resumo-do-perfil'
import { CartaoMeuPonto } from '@/components/layout/cartao-meu-ponto'
import { BotaoAprovacoesPendentes } from '@/components/layout/botao-aprovacoes-pendentes'
import { textoVersaoSistema } from '@/lib/versao-sistema'

const TITULOS_POR_ROTA: Record<string, string> = {
  '/login': 'Login',
  '/inicio': 'In??cio',
  '/cadastros': 'Empresas',
  '/users': 'Usu??rios',
  '/papeis': 'Gerenciar pap??is',
  '/auditoria': 'Auditoria',
  '/auditoria-entradas': 'Auditoria de entradas',
  '/configuracoes': 'Configura????es',
  '/clientes': 'Clientes',
  '/clientes/aprovacao': 'Aprova????o de clientes',
  '/fornecedores': 'Fornecedores',
  '/transportadoras': 'Transportadoras',
  '/funcionarios': 'Funcion??rios',
  '/devolucoes-venda': 'Devolu????o de vendas',
  '/vida-cliente': 'Vida do cliente',
  '/vida-fornecedor': 'Vida do fornecedor',
  '/confirmar-devolucao': 'Confirmar devolu????o',
  '/notas-fiscais/emissao': 'Emiss??o de nota fiscal',
  '/notas-fiscais/manual': 'Gerar nota manual',
  '/notas-fiscais/apuracao': 'Apura????o de impostos',
  '/pessoas/jornadas': 'Jornadas',
  '/pessoas/feriados': 'Feriados',
  '/pessoas/vale-transporte': 'Vale-transporte',
  '/pessoas/cargos': 'Cargos',
  '/pessoas/controle-ponto': 'Controle de ponto',
  '/pessoas/contratacao': 'Contrata????o',
  '/pessoas/salarios': 'Sal??rios',
  '/pessoas/contra-cheques': 'Contra cheques',
  '/pessoas/desempenho': 'Desempenho',
  '/pessoas/ferias': 'F??rias',
  '/produtos': 'Produtos',
  '/sugestao-compras': 'Sugest??o de compras',
  '/dashboard': 'Dashboard',
  '/pedidos-compra': 'Pedidos de compra',
  '/pedidos-compra/novo': 'Novo pedido de compra',
  '/entrada-notas': 'Entrada de Notas',
  '/contagens': 'Contagens de entrada',
  '/estoque': 'Estoque',
  '/enderecos-wms': 'Endere??os WMS',
  '/saldos-endereco': 'Saldo por endere??o',
  '/requisicoes': 'Requisi????es',
  '/requisicoes/nova': 'Nova requisi????o',
  '/separacao': 'Separa????o de pedidos',
  '/separacao/missao': 'Minha miss??o',
  '/separacao/indicadores': 'Indicadores da separa????o',
  '/separacao/conferencia': 'Confer??ncia da separa????o',
  '/entregas': 'Entregas e retiradas',
  '/totem-retirada': 'Totem de retirada',
  '/aprovacoes-pendentes': 'Aprova????es pendentes',
  '/relatorios/dre': 'DRE',
  '/relatorios/comissao': 'Comiss??o',
  '/relatorios/vendas': 'Vendas',
  '/relatorios/estoque': 'Estoque',
  '/estrutura-wms': 'Estrutura WMS',
  '/contas-a-pagar': 'Contas a Pagar',
  '/contas-a-receber': 'Contas a Receber',
  '/contas': 'Contas',
  '/pendencias': 'Pend??ncias',
}

const PREFIXOS_TITULO: { prefixo: string; titulo: string }[] = [
  { prefixo: '/auditoria-entradas/', titulo: 'Auditoria de entradas' },
  { prefixo: '/pedidos-compra/', titulo: 'Pedido de compra' },
  { prefixo: '/entrada-notas/', titulo: 'Entrada de Notas' },
  { prefixo: '/contagens/', titulo: 'Contagem de entrada' },
  { prefixo: '/requisicoes/', titulo: 'Requisi????o' },
  { prefixo: '/separacao/', titulo: 'Separa????o de pedidos' },
]

function resolverTituloRota(caminho: string | null): string {
  if (!caminho) return 'Sistema de Gest??o'
  if (TITULOS_POR_ROTA[caminho]) {
    return TITULOS_POR_ROTA[caminho]
  }
  if (/\/requisicoes\/[^/]+\/executar\/?$/.test(caminho)) {
    return 'Executar requisi????o'
  }
  if (/\/auditoria-entradas\/[^/]+\/precificacao\/?$/.test(caminho)) {
    return 'Precifica????o'
  }

  for (const { prefixo, titulo } of PREFIXOS_TITULO) {
    if (caminho.startsWith(prefixo) && caminho.length > prefixo.length) {
      return titulo
    }
  }

  return 'Sistema de Gest??o'
}

type Props = {
  titulo?: string
  acoes?: React.ReactNode
  aoAbrirMenuMobile?: () => void
}

export function Cabecalho({ titulo, acoes, aoAbrirMenuMobile }: Props) {
  const caminhoAtual = usePathname()
  const tituloExibido = titulo ?? resolverTituloRota(caminhoAtual)
  const { estaAutenticado, perfil } = useSessaoDoUsuario()
  const logado = estaAutenticado && perfil

  return (
    <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-border bg-background px-4 py-2 print:hidden sm:h-14 sm:flex-nowrap sm:py-0 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0"
          onClick={aoAbrirMenuMobile}
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </Button>
        <h2 className="truncate text-base font-semibold tracking-tight sm:text-lg">
          {tituloExibido}
        </h2>
      </div>
      {logado && (
        // No celular vira uma segunda linha da barra (com o texto); nas telas maiores fica ao lado dos outros itens.
        <div className="order-last flex w-full items-center gap-1.5 sm:order-none sm:w-auto sm:shrink-0 sm:gap-3">
          <CartaoMeuPonto key={perfil.usuario.id} />
          {perfil.ehAdmin && <BotaoAprovacoesPendentes />}
        </div>
      )}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <span
          className="hidden max-w-[11rem] truncate text-[11px] text-muted-foreground sm:inline lg:max-w-none"
          title={textoVersaoSistema()}
        >
          {textoVersaoSistema()}
        </span>
        <SinoPendencias />
        <AlternadorDeTema />
        <SeletorDeEmpresa />
        {acoes && <div className="flex items-center gap-2">{acoes}</div>}
        {logado && <ResumoDoPerfil perfil={perfil} />}
      </div>
    </header>
  )
}
