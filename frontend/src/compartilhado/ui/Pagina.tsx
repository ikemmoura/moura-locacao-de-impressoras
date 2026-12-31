import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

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

export function Voltar({ para, children }: { para: string; children: ReactNode }) {
  return (
    <Link to={para} className="mb-3 inline-flex items-center gap-1 text-marca hover:underline">
      <ArrowLeft size={18} />
      {children}
    </Link>
  )
}

/** Um dado e o seu nome, dentro de um `<dl>`. */
export function Termo({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-suave">{nome}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  )
}
