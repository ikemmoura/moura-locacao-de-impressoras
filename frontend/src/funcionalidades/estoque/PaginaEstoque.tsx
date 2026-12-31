import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { estaAcabando, NOME_CATEGORIA_PRODUTO, type Produto } from '../../../../shared/dominio/estoque'
import { Aviso, Botao, CampoBusca, Filtro, Paginacao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioProduto, OPCOES_CATEGORIA } from './FormularioProduto'

export function PaginaEstoque() {
  const { data, error, filtros, filtrar } = useLista<Produto>('estoque')
  const [novo, setNovo] = useState(false)
  const navegar = useNavigate()
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setNovo(true)}>
            <Plus size={18} />
            Novo produto
          </Botao>
        }
      >
        Estoque
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por produto ou impressora"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Em uso'],
            ['acabando', 'Acabando'],
            ['inativos', 'Fora de uso'],
          ]}
          mudar={(v) => filtrar('situacao', v)}
        />
        <Filtro
          rotulo="Categoria"
          valor={filtros.get('categoria') ?? ''}
          opcoes={[['', 'Todas as categorias'], ...OPCOES_CATEGORIA]}
          mudar={(v) => filtrar('categoria', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={(p) => navegar(`/estoque/${p.id}`)}
            colunas={[
              {
                titulo: 'Produto',
                celula: (p) => (
                  <>
                    {p.nome}
                    {p.serveEm && <span className="block font-normal text-suave">{p.serveEm}</span>}
                  </>
                ),
              },
              {
                titulo: 'Categoria',
                soTelaGrande: true,
                celula: (p) => NOME_CATEGORIA_PRODUTO[p.categoria],
              },
              {
                titulo: 'Custo médio',
                soTelaGrande: true,
                direita: true,
                celula: (p) => formatarReais(p.custoCentavos),
              },
              {
                titulo: 'Saldo',
                direita: true,
                celula: (p) => (
                  <>
                    <span className="font-semibold">{p.saldo.toLocaleString('pt-BR')}</span>
                    {estaAcabando(p) && <span className="block text-sm text-erro">Acabando</span>}
                  </>
                ),
              },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhum produto encontrado com estes filtros.'
              : 'Nenhum produto cadastrado. Cadastre toners, peças e papel e depois registre as compras.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {novo && (
        <FormularioProduto fechar={() => setNovo(false)} aoCriar={(id) => navegar(`/estoque/${id}`)} />
      )}
    </>
  )
}
