import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { NOME_STATUS_ORDEM, STATUS_ORDEM, type ResumoOrdem } from '../../../../shared/dominio/ordem'
import {
  Aviso,
  Botao,
  CampoBusca,
  EtiquetaSituacao,
  Filtro,
  Paginacao,
  Tabela,
  Titulo,
  Vazio,
} from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { NovaOrdem } from './NovaOrdem'

export function PaginaOrdens() {
  const { data, error, filtros, filtrar } = useLista<ResumoOrdem>('ordens')
  const [criando, setCriando] = useState(false)
  const navegar = useNavigate()
  const abrir = (o: { id: string }) => void navegar(`/ordens/${o.id}`)
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setCriando(true)}>
            <Plus size={18} />
            Nova ordem
          </Botao>
        }
      >
        Ordens de serviço
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por cliente, equipamento ou número"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Em andamento'],
            ...STATUS_ORDEM.map((s) => [s, NOME_STATUS_ORDEM[s]] as const),
            ['todas', 'Todas'],
          ]}
          mudar={(v) => filtrar('situacao', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <Tabela
            itens={data.itens}
            abrir={abrir}
            colunas={[
              {
                titulo: 'Cliente',
                celula: (o) => (
                  <>
                    {o.clienteNome}
                    <span className="block font-normal text-suave">
                      Ordem {o.numero}, {o.equipamento}
                    </span>
                  </>
                ),
              },
              { titulo: 'Aberta em', soTelaGrande: true, celula: (o) => formatarData(o.abertaEm) },
              {
                titulo: 'Situação',
                celula: (o) => <EtiquetaSituacao valor={o.status} nomes={NOME_STATUS_ORDEM} />,
              },
              {
                titulo: 'Total',
                direita: true,
                soTelaGrande: true,
                celula: (o) => <span className="whitespace-nowrap">{formatarReais(o.totalCentavos)}</span>,
              },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size ? 'Nenhuma ordem encontrada com estes filtros.' : 'Nenhuma ordem em andamento.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {criando && <NovaOrdem fechar={() => setCriando(false)} aoCriar={abrir} />}
    </>
  )
}
