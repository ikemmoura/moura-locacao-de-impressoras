import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { custoTotal, type ResumoManutencao } from '../../../../shared/dominio/manutencao'
import { Aviso, Botao, CampoBusca, Filtro, Paginacao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { AbrirChamado } from './AbrirChamado'
import { EtiquetaManutencao } from './EtiquetaManutencao'

export function PaginaManutencoes() {
  const { data, error, filtros, filtrar } = useLista<ResumoManutencao>('manutencoes')
  const [abrindo, setAbrindo] = useState(false)
  const navegar = useNavigate()
  const irPara = (id: string) => navegar(`/manutencoes/${id}`)
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setAbrindo(true)}>
            <Plus size={18} />
            Abrir chamado
          </Botao>
        }
      >
        Manutenção
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por impressora, série ou cliente"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Abertos'],
            ['concluida', 'Concluídos'],
            ['cancelada', 'Cancelados'],
            ['todas', 'Todos'],
          ]}
          mudar={(v) => filtrar('situacao', v)}
        />
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <ListaDeChamados chamados={data.itens} abrir={(m) => irPara(m.id)} />
        ) : (
          <Vazio>
            {filtros.size ? 'Nenhum chamado encontrado com estes filtros.' : 'Nenhum chamado aberto.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {abrindo && <AbrirChamado fechar={() => setAbrindo(false)} aoAbrir={irPara} />}
    </>
  )
}

type PropsLista = { chamados: ResumoManutencao[]; abrir: (m: ResumoManutencao) => void }

function ListaDeChamados({ chamados, abrir }: PropsLista) {
  return (
    <Tabela
      itens={chamados}
      abrir={abrir}
      colunas={[
        {
          titulo: 'Chamado',
          celula: (m) => (
            <>
              {m.numero}. {m.problema}
              <span className="block font-normal text-suave">
                {m.impressora}, série {m.numeroSerie}
              </span>
            </>
          ),
        },
        {
          titulo: 'Onde está',
          celula: (m) => (
            <>
              {m.clienteNome ?? 'Conosco'}
              {m.setor && <span className="block text-suave">{m.setor}</span>}
            </>
          ),
        },
        { titulo: 'Aberto em', soTelaGrande: true, celula: (m) => formatarData(m.abertaEm) },
        { titulo: 'Situação', soTelaGrande: true, celula: (m) => <EtiquetaManutencao valor={m.status} /> },
        {
          titulo: 'Custo',
          soTelaGrande: true,
          direita: true,
          celula: (m) => formatarReais(custoTotal(m)),
        },
      ]}
    />
  )
}
