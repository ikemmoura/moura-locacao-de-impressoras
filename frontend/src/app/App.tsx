import { useQuery } from '@tanstack/react-query'
import { Navigate, Route, Routes } from 'react-router'
import type { Usuario } from '../../../shared/dominio/usuario'
import { api } from '../compartilhado/api'
import { ContextoUsuario } from '../compartilhado/sessao'
import { Botao } from '../compartilhado/ui'
import { Abas } from './Abas'
import { Menu } from './Menu'
import { menuDo, telasInternasDo, type Aba, type Tela } from './paginas'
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

  const menu = menuDo(usuario.papel)
  return (
    <ContextoUsuario value={usuario}>
      <div className="md:grid md:min-h-dvh md:grid-cols-[15rem_1fr] print:block">
        <Menu itens={menu} />
        <main className="mx-auto w-full max-w-6xl min-w-0 p-4 pb-24 md:p-8 print:max-w-none print:p-0">
          <Routes>
            {menu.map((item) => ('abas' in item ? rotasDasAbas(item) : rotaDaTela(item)))}
            {telasInternasDo(usuario.papel).map(rotaDaTela)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </ContextoUsuario>
  )
}

const rotaDaTela = ({ rota, Pagina }: Tela) => <Route key={rota} path={rota} element={<Pagina />} />

/** O item do menu abre a primeira aba. */
const rotasDasAbas = ({ rota, nome, abas }: { rota: string; nome: string; abas: Aba[] }) => (
  <Route key={rota} path={rota} element={<Abas nome={nome} abas={abas} />}>
    <Route index element={<Navigate to={abas[0]!.rota} replace />} />
    {abas.map(rotaDaTela)}
  </Route>
)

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
