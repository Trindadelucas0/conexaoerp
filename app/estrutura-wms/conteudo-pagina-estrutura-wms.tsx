'use client'

import Link from 'next/link'
import { CardPadrao } from '@/components/ui/card-padrao'

export function ConteudoDaPaginaEstruturaWms() {
  return (
    <CardPadrao titulo="Estrutura WMS">
      <p className="text-sm text-muted-foreground">
        O cadastro do dep??sito (Departamento, Rua, Pr??dio, N??vel e Apartamento) fica em{' '}
        <Link href="/enderecos-wms" className="underline underline-offset-2">
          Endere??os WMS
        </Link>
        . Use <strong>Cadastrar endere??os</strong> para um apartamento ou uma faixa; a pr??via mostra
        o c??digo completo antes de gravar.
      </p>
    </CardPadrao>
  )
}
