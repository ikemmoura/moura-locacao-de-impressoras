import { NavLink, Outlet } from 'react-router'
import type { Aba } from './paginas'

const classeDaAba = ({ isActive }: { isActive: boolean }) =>
  `-mb-px border-b-2 px-3 py-2 ${
    isActive ? 'border-marca font-semibold text-marca' : 'border-transparent text-suave hover:text-marca'
  }`

/** As telas de um mesmo item do menu. Com uma só, as abas não aparecem. */
export function Abas({ nome, abas }: { nome: string; abas: Aba[] }) {
  return (
    <>
      {abas.length > 1 && (
        <nav aria-label={nome} className="mb-5 flex gap-1 border-b border-linha">
          {abas.map((aba) => (
            <NavLink key={aba.rota} to={aba.rota} className={classeDaAba}>
              {aba.nome}
            </NavLink>
          ))}
        </nav>
      )}
      <Outlet />
    </>
  )
}
