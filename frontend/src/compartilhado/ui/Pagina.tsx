import type { ReactNode } from 'react'

export function Titulo({ children, acoes }: { children: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{children}</h1>
      <div className="flex flex-wrap gap-2">{acoes}</div>
    </header>
  )
}

export function Aviso({ tipo = 'erro', children }: { tipo?: 'erro' | 'info'; children: ReactNode }) {
  const cor =
    tipo === 'erro' ? 'border-erro/30 bg-red-50 text-erro' : 'border-marca/20 bg-marca-clara text-marca-forte'
  return (
    <div role={tipo === 'erro' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-sm ${cor}`}>
      {children}
    </div>
  )
}

export function Vazio({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-linha bg-white px-6 py-12 text-center text-sm text-suave">
      {children}
    </div>
  )
}
