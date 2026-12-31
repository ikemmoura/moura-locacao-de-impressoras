import { useQuery } from '@tanstack/react-query'
import { Navigate, Route, Routes } from 'react-router'
import { podeEditar, type Area, type Usuario } from '../../../shared/dominio/usuario'
import { api } from '../compartilhado/api'
import { ContextoUsuario } from '../compartilhado/sessao'
import { Botao } from '../compartilhado/ui'
import { Menu } from './Menu'
import { PAGINAS, PAGINAS_INTERNAS } from './paginas'
import { TelaDeEntrada } from './TelaDeEntrada'

export function App() {
  const { data: usuario, error } = useQuery({ queryKey: ['eu'], queryFn: () => api<Usuario>('/eu') })
  if (error && !usuario) return <SemAcesso motivo={error.message} />
  if (!usuario)
    return (
      <TelaDeEntrada>
        <p className="text-suave">Carregando…</p>
      </TelaDeEntrada>
    )

  const permitida = ({ area, incluidaEm }: { area?: Area; incluidaEm?: Area }) =>
    (!area || podeEditar(usuario.papel, area)) && !(incluidaEm && podeEditar(usuario.papel, incluidaEm))
  const paginas = PAGINAS.filter(permitida)
  return (
    <ContextoUsuario value={usuario}>
      <div className="md:grid md:min-h-dvh md:grid-cols-[15rem_1fr]">
        <Menu paginas={paginas} />
        <main className="mx-auto w-full max-w-6xl min-w-0 p-4 pb-24 md:p-8">
          <Routes>
            {[...paginas, ...PAGINAS_INTERNAS.filter(permitida)].map(({ rota, Pagina }) => (
              <Route key={rota} path={rota} element={<Pagina />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </ContextoUsuario>
  )
}

function SemAcesso({ motivo }: { motivo: string }) {
  return (
    <TelaDeEntrada>
      <p role="alert">{motivo}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Botao onClick={() => location.reload()}>Recarregar</Botao>
        <a
          href="/cdn-cgi/access/logout"
          className="inline-flex min-h-10 items-center px-3 text-marca underline"
        >
          Entrar com outro e-mail
        </a>
      </div>
    </TelaDeEntrada>
  )
}
