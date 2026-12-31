import { Ellipsis, LogOut } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { NOME_PAPEL } from '../../../shared/dominio/usuario'
import { useUsuario } from '../compartilhado/sessao'
import { Fita } from '../marca/Fita'
import { LogoMoura } from '../marca/Logo'
import type { ItemDoMenu } from './paginas'

/** Quantos itens cabem na barra do celular; os demais ficam em "Mais". */
const ITENS_NO_CELULAR = 4

const URL_SAIR = '/cdn-cgi/access/logout'

const classeDoItem = ({ isActive }: { isActive: boolean }) =>
  `flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-xs md:flex-row md:gap-3 md:rounded-md md:px-3 md:py-2.5 md:text-base ${
    isActive
      ? 'font-semibold text-white md:bg-marca [&_svg]:text-seta'
      : 'text-white/75 hover:text-white md:hover:bg-white/10'
  }`

/** Lateral em telas grandes; no celular, barra no rodapé com a logo no topo. */
export function Menu({ itens }: { itens: ItemDoMenu[] }) {
  const usuario = useUsuario()
  const [expandido, setExpandido] = useState(false)
  const temMais = itens.length > ITENS_NO_CELULAR + 1
  const escondido = (indice: number) => temMais && !expandido && indice >= ITENS_NO_CELULAR
  return (
    <>
      <header className="flex items-center justify-between bg-white px-4 py-2 md:hidden print:hidden">
        <LogoMoura className="w-24" />
        <LinkSair className="text-suave" />
      </header>
      <aside className="fixed inset-x-0 bottom-0 z-30 bg-marca-noite md:sticky md:top-0 md:flex md:h-dvh md:flex-col print:hidden">
        <div className="hidden bg-white md:block">
          <LogoMoura className="mx-auto w-44 pt-6 pb-1" />
          <Fita className="h-8" />
        </div>
        <nav aria-label="Principal" className="grid grid-cols-5 md:mt-4 md:grid-cols-1 md:gap-1 md:px-3">
          {itens.map(({ rota, nome, Icone, Selo }, indice) => (
            <NavLink
              key={rota}
              to={rota}
              end={rota === '/'}
              onClick={() => setExpandido(false)}
              className={(estado) => `${classeDoItem(estado)} ${escondido(indice) ? 'max-md:hidden' : ''}`}
            >
              <Icone size={20} />
              {nome}
              {Selo && <Selo />}
            </NavLink>
          ))}
          {temMais && (
            <button
              type="button"
              aria-expanded={expandido}
              onClick={() => setExpandido(!expandido)}
              className="flex flex-col items-center gap-1 py-2 text-xs text-white/75 md:hidden"
            >
              <Ellipsis size={20} />
              {expandido ? 'Menos' : 'Mais'}
            </button>
          )}
        </nav>
        <div className="mt-auto hidden items-center gap-2 border-t border-white/15 p-4 text-white md:flex">
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-semibold">{usuario.nome}</p>
            <p className="text-white/75">{NOME_PAPEL[usuario.papel]}</p>
          </div>
          <LinkSair className="hover:bg-white/10" />
        </div>
      </aside>
    </>
  )
}

function LinkSair({ className }: { className: string }) {
  return (
    <a
      href={URL_SAIR}
      aria-label="Sair"
      title="Sair"
      className={`grid size-11 place-items-center rounded-md ${className}`}
    >
      <LogOut size={18} />
    </a>
  )
}
