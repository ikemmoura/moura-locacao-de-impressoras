import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { ResumoCliente } from '../../../../shared/dominio/cliente'
import { formatarDocumento } from '../../../../shared/dominio/documento'
import { usePode } from '../../compartilhado/sessao'
import { Aviso, Botao, CampoBusca, Filtro, Paginacao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { EditarCliente } from './EditarCliente'
import { CLIENTE_NOVO, FormularioCliente } from './FormularioCliente'

export function PaginaClientes() {
  const { data, error, filtros, filtrar } = useLista<ResumoCliente>('clientes')
  const [aberto, setAberto] = useState<string | 'novo'>()
  const pode = usePode('clientes')
  return (
    <>
      <Titulo
        acoes={
          pode && (
            <Botao onClick={() => setAberto('novo')}>
              <Plus size={18} />
              Novo cliente
            </Botao>
          )
        }
      >
        Clientes
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por nome, CPF/CNPJ, telefone…"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Ativos'],
            ['inativos', 'Inativos'],
            ['todos', 'Todos'],
          ]}
          mudar={(v) => filtrar('situacao', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={(c) => setAberto(c.id)}
            colunas={[
              {
                titulo: 'Cliente',
                celula: (c) => (
                  <>
                    {c.nome}
                    {c.nomeFantasia && <span className="block font-normal text-suave">{c.nomeFantasia}</span>}
                  </>
                ),
              },
              {
                titulo: 'CPF / CNPJ',
                soTelaGrande: true,
                celula: (c) => (
                  <span className="whitespace-nowrap tabular-nums">{formatarDocumento(c.documento)}</span>
                ),
              },
              { titulo: 'Telefone', celula: (c) => <span className="whitespace-nowrap">{c.telefone}</span> },
              { titulo: 'Situação', soTelaGrande: true, celula: (c) => (c.ativo ? 'Ativo' : 'Inativo') },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhum cliente encontrado com estes filtros.'
              : 'Nenhum cliente cadastrado ainda.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {aberto === 'novo' && <FormularioCliente inicial={CLIENTE_NOVO} fechar={() => setAberto(undefined)} />}
      {aberto && aberto !== 'novo' && <EditarCliente id={aberto} fechar={() => setAberto(undefined)} />}
    </>
  )
}
