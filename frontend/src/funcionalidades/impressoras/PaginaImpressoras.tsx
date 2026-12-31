import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { disponiveis, nomeDoModelo, type Modelo } from '../../../../shared/dominio/modelo'
import { usePode } from '../../compartilhado/sessao'
import { Aviso, Botao, CampoBusca, Paginacao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioModelo } from './FormularioModelo'

export function PaginaImpressoras() {
  const { data, error, filtros, filtrar } = useLista<Modelo>('modelos')
  const [novo, setNovo] = useState(false)
  const pode = usePode('impressoras')
  const navegar = useNavigate()
  return (
    <>
      <Titulo
        acoes={
          pode && (
            <Botao onClick={() => setNovo(true)}>
              <Plus size={18} />
              Novo modelo
            </Botao>
          )
        }
      >
        Impressoras
      </Titulo>
      <div className="mb-4 flex">
        <CampoBusca
          rotulo="Buscar por modelo ou número de série"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={(m) => navegar(`/impressoras/${m.id}`)}
            colunas={[
              {
                titulo: 'Modelo',
                celula: (m) => (
                  <>
                    {nomeDoModelo(m)}
                    <span className="block font-normal text-suave">{m.colorida ? 'Colorida' : 'P&B'}</span>
                  </>
                ),
              },
              { titulo: 'Total', direita: true, celula: (m) => m.quantidade },
              { titulo: 'Locadas', direita: true, soTelaGrande: true, celula: (m) => m.contagem.locada },
              {
                titulo: 'Em manutenção',
                direita: true,
                soTelaGrande: true,
                celula: (m) => m.contagem.manutencao,
              },
              {
                titulo: 'Disponíveis',
                direita: true,
                celula: (m) => <span className="font-semibold">{disponiveis(m)}</span>,
              },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhum modelo encontrado.'
              : 'Nenhum modelo cadastrado. Cadastre cada modelo com a quantidade que você tem.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {novo && <FormularioModelo fechar={() => setNovo(false)} />}
    </>
  )
}
