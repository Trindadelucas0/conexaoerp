'use client'

/** Vendas ??? Vida do cliente ??? tudo que o cliente j?? comprou: pedidos, itens, financeiro, notas e devolu????es. */
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { TelaVida } from '@/components/vida/tela-vida'

export default function PaginaVidaDoCliente() {
  return (
    <ProtegerRota chaveDaPagina="vida-cliente">
      <TelaVida recurso="vida-cliente" quem="cliente" caminho="Vendas > Vida do cliente" titulo="Vida do cliente" rotuloTotal="Comprou" rotuloMovimentos="pedido(s)" />
    </ProtegerRota>
  )
}
