import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Impressora } from '../../../../shared/dominio/impressora'
import { usePode } from '../../compartilhado/sessao'
import {
  Aviso,
  Botao,
  CampoBusca,
  Filtro,
  Paginacao,
  Status,
  Tabela,
  Titulo,
  Vazio,
} from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioImpressora, OPCOES_STATUS } from './FormularioImpressora'

export function PaginaImpressoras() {
  const { data, error, filtros, filtrar } = useLista<Impressora>('impressoras')
  const [aberta, setAberta] = useState<Impressora | 'nova'>()
  const pode = usePode('impressoras')
  return (
    <>
      <Titulo
        acoes={
          pode && (
            <Botao onClick={() => setAberta('nova')}>
              <Plus size={18} />
              Nova impressora
            </Botao>
          )
        }
      >
        Impressoras
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por série, patrimônio, marca…"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Status"
          valor={filtros.get('status') ?? ''}
          opcoes={[['', 'Todos os status'], ...OPCOES_STATUS]}
          mudar={(v) => filtrar('status', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={setAberta}
            colunas={[
              {
                titulo: 'Impressora',
                celula: (i) => (
                  <>
                    {i.marca} {i.modelo}
                    <span className="block font-normal text-suave">{i.numeroSerie}</span>
                  </>
                ),
              },
              { titulo: 'Patrimônio', soTelaGrande: true, celula: (i) => i.patrimonio },
              { titulo: 'Tipo', soTelaGrande: true, celula: (i) => (i.colorida ? 'Colorida' : 'P&B') },
              {
                titulo: 'Contador inicial',
                soTelaGrande: true,
                direita: true,
                celula: (i) => (i.contadorPb + i.contadorCor).toLocaleString('pt-BR'),
              },
              { titulo: 'Status', celula: (i) => <Status valor={i.status} /> },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhuma impressora encontrada com estes filtros.'
              : 'Nenhuma impressora cadastrada ainda.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {aberta && (
        <FormularioImpressora
          impressora={aberta === 'nova' ? undefined : aberta}
          fechar={() => setAberta(undefined)}
        />
      )}
    </>
  )
}
