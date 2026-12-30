import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { EntradaUsuario } from '../../../../shared/contratos/usuario'
import { NOME_PAPEL, PAPEIS, type Usuario } from '../../../../shared/dominio/usuario'
import { api } from '../../compartilhado/api'
import { useUsuario } from '../../compartilhado/sessao'
import { Campo, JanelaFormulario, Marcador, Selecao } from '../../compartilhado/ui'

export function FormularioUsuario({ usuario, fechar }: { usuario?: Usuario; fechar: () => void }) {
  const [u, setU] = useState<EntradaUsuario>(
    usuario ?? { nome: '', email: '', papel: 'tecnico', ativo: true },
  )
  const cache = useQueryClient()
  const souEu = useUsuario().id === usuario?.id
  return (
    <JanelaFormulario
      titulo={usuario ? usuario.nome : 'Novo usuário'}
      fechar={fechar}
      salvar={async () => {
        await api(usuario ? `/usuarios/${usuario.id}` : '/usuarios', usuario ? 'PUT' : 'POST', u)
        void cache.invalidateQueries({ queryKey: ['usuarios'] })
        void cache.invalidateQueries({ queryKey: ['eu'] })
        fechar()
      }}
    >
      <div className="grid gap-4">
        <Campo rotulo="Nome" nome="nome" value={u.nome} mudar={(nome) => setU({ ...u, nome })} />
        <Campo
          rotulo="E-mail"
          nome="email"
          type="email"
          disabled={souEu}
          value={u.email}
          mudar={(email) => setU({ ...u, email })}
        />
        <Selecao
          rotulo="Perfil"
          disabled={souEu}
          valor={u.papel}
          opcoes={PAPEIS.map((p) => [p, NOME_PAPEL[p]] as const)}
          mudar={(papel) => setU({ ...u, papel })}
        />
        <ul className="text-sm text-suave">
          <li>Administrador: acesso total, inclusive usuários.</li>
          <li>Financeiro: clientes, impressoras e importação.</li>
          <li>Técnico: edita impressoras e só consulta clientes.</li>
        </ul>
        {usuario && (
          <Marcador
            rotulo="Acesso liberado"
            disabled={souEu}
            valor={u.ativo ?? true}
            mudar={(ativo) => setU({ ...u, ativo })}
          />
        )}
      </div>
    </JanelaFormulario>
  )
}
