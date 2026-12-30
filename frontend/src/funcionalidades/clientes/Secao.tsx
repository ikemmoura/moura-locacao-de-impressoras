import { Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Botao } from '../../compartilhado/ui'

export function Secao({
  titulo,
  adicionar,
  children,
}: {
  titulo: string
  adicionar?: () => void
  children: ReactNode[]
}) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">{titulo}</h3>
        {adicionar && (
          <Botao variante="discreto" className="!px-2" onClick={adicionar}>
            <Plus size={16} />
            Adicionar
          </Botao>
        )}
      </div>
      {children.length ? (
        <div className="grid gap-3">{children}</div>
      ) : (
        <p className="text-sm text-suave">Nenhum cadastrado.</p>
      )}
    </section>
  )
}

export function Item({ remover, children }: { remover?: () => void; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-linha p-4">
      <div className="grid gap-3 sm:grid-cols-6">{children}</div>
      {remover && (
        <Botao variante="discreto" className="mt-2 -ml-2 !px-2 !text-erro hover:!bg-red-50" onClick={remover}>
          <Trash2 size={16} />
          Remover
        </Botao>
      )}
    </div>
  )
}
