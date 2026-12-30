import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Botao } from './Botao'

export type Coluna<T> = {
  titulo: string
  celula: (item: T) => ReactNode
  direita?: boolean
  soTelaGrande?: boolean
}

/** A primeira coluna abre o registro e funciona também pelo teclado. */
export function Tabela<T extends { id: string }>({
  colunas,
  itens,
  abrir,
}: {
  colunas: Coluna<T>[]
  itens: T[]
  abrir: (item: T) => void
}) {
  const classe = (c: Coluna<T>) =>
    `px-4 py-3 ${c.direita ? 'text-right tabular-nums' : ''} ${c.soTelaGrande ? 'hidden md:table-cell' : ''}`
  return (
    <div className="overflow-x-auto rounded-lg border border-linha bg-white">
      <table className="w-full text-left text-base">
        <thead className="border-b border-linha text-suave">
          <tr>
            {colunas.map((c) => (
              <th key={c.titulo} scope="col" className={`${classe(c)} font-medium`}>
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {itens.map((item) => (
            <tr
              key={item.id}
              onClick={() => abrir(item)}
              className="cursor-pointer border-b border-linha last:border-0 hover:bg-fundo"
            >
              {colunas.map((c, i) => (
                <td key={c.titulo} className={classe(c)}>
                  {i ? (
                    c.celula(item)
                  ) : (
                    <button
                      type="button"
                      className="text-left font-medium"
                      onClick={(e) => {
                        e.stopPropagation()
                        abrir(item)
                      }}
                    >
                      {c.celula(item)}
                    </button>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Paginacao({
  total,
  pagina,
  porPagina,
  mudar,
}: {
  total: number
  pagina: number
  porPagina: number
  mudar: (p: number) => void
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina))
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-suave">
      <span>{total === 1 ? '1 registro' : `${total.toLocaleString('pt-BR')} registros`}</span>
      {paginas > 1 && (
        <div className="flex items-center gap-2">
          <Botao
            variante="secundario"
            aria-label="Página anterior"
            className="!px-2"
            disabled={pagina <= 1}
            onClick={() => mudar(pagina - 1)}
          >
            <ChevronLeft size={18} />
          </Botao>
          {pagina} de {paginas}
          <Botao
            variante="secundario"
            aria-label="Próxima página"
            className="!px-2"
            disabled={pagina >= paginas}
            onClick={() => mudar(pagina + 1)}
          >
            <ChevronRight size={18} />
          </Botao>
        </div>
      )}
    </div>
  )
}
