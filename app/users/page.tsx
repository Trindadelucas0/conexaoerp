'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Usu??rios agora s??o os funcion??rios com acesso ao sistema (Cadastros ??? Funcion??rios). */
export default function PaginaUsuarios() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/funcionarios')
  }, [router])
  return <p className="text-sm text-muted-foreground">Usu??rios agora ficam em Cadastros ??? Funcion??rios. Redirecionando???</p>
}
