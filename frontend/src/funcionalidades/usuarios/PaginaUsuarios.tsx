import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { NOME_PAPEL, type Usuario } from '../../../../shared/dominio/usuario'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Tabela, Titulo } from '../../compartilhado/ui'
import { FormularioUsuario } from './FormularioUsuario'

export function PaginaUsuarios() {
  const { data, error } = useQuery({ queryKey: ['usuarios'], queryFn: () => api<Usuario[]>('/usuarios') })
  const [aberto, setAberto] = useState<Usuario | 'novo'>()
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setAberto('novo')}>
            <Plus size={18} />
            Novo usuário
          </Botao>
        }
      >
        Usuários
      </Titulo>
      <div className="mb-4">
        <Aviso tipo="info">
          Além de cadastrar aqui, libere o e-mail da pessoa no Cloudflare Access. Sem os dois, ela não entra.
        </Aviso>
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data && (
        <Tabela
          itens={data}
          abrir={setAberto}
          colunas={[
            {
              titulo: 'Nome',
              celula: (u) => (
                <>
                  {u.nome}
                  <span className="block font-normal text-suave">{u.email}</span>
                </>
              ),
            },
            { titulo: 'Perfil', celula: (u) => NOME_PAPEL[u.papel] },
            { titulo: 'Acesso', celula: (u) => (u.ativo ? 'Liberado' : 'Bloqueado') },
          ]}
        />
      )}
      {aberto && (
        <FormularioUsuario
          usuario={aberto === 'novo' ? undefined : aberto}
          fechar={() => setAberto(undefined)}
        />
      )}
    </>
  )
}
