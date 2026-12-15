'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Pap??is agora s??o os cargos (Pessoas ??? Cargos, se????o Acesso ao sistema). */
export default function PaginaPapeis() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/pessoas/cargos')
  }, [router])
  return <p className="text-sm text-muted-foreground">Pap??is agora s??o os cargos em Pessoas ??? Cargos. Redirecionando???</p>
}
