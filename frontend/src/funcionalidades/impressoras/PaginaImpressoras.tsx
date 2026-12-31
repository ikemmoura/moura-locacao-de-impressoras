import { Plus } from 'lucide-react'
import { useState } from 'react'
import { disponiveis, nomeDoModelo, type Modelo } from '../../../../shared/dominio/modelo'
import { Aviso, Botao, CampoBusca, Paginacao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioModelo } from './FormularioModelo'

export function PaginaImpressoras() {
  const { data, error, filtros, filtrar } = useLista<Modelo>('modelos')
  const [janela, setJanela] = useState<{ modelo?: Modelo }>()
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setJanela({})}>
            <Plus size={18} />
            Novo modelo
          </Botao>
        }
      >
        Impressoras
      </Titulo>
      <div className="mb-4 flex">
        <CampoBusca rotulo="Buscar modelo" valor={filtros.get('q') ?? ''} mudar={(v) => filtrar('q', v)} />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={(modelo) => setJanela({ modelo })}
            colunas={[
              { titulo: 'Modelo', celula: nomeDoModelo },
              { titulo: 'Total', direita: true, celula: (m) => m.quantidade },
              { titulo: 'Locadas', direita: true, soTelaGrande: true, celula: (m) => m.locadas },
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
      {janela && <FormularioModelo {...janela} fechar={() => setJanela(undefined)} />}
    </>
  )
}
