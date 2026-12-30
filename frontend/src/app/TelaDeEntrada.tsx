import type { ReactNode } from 'react'
import { LogoCompleta } from '../marca/Logo'

/** O que se vê antes de o sistema abrir: carregando ou sem acesso. */
export function TelaDeEntrada({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-6 bg-white p-6 text-center">
      <LogoCompleta className="w-full max-w-md" />
      <p className="font-titulo text-lg font-semibold text-marca">Mais de 40 anos no mercado</p>
      {children}
    </main>
  )
}
