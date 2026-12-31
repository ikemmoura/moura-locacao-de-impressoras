import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { NOME_SITUACAO } from '../../../../shared/dominio/cobranca'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { situacaoDe } from '../../../../shared/dominio/pagamento'
import type { ResumoVenda } from '../../../../shared/dominio/venda'
import {
  Aviso,
  Botao,
  CampoBusca,
  EtiquetaSituacao,
  Paginacao,
  Tabela,
  Titulo,
  Vazio,
} from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { NovaVenda } from './NovaVenda'

export function PaginaVendas() {
  const { data, error, filtros, filtrar } = useLista<ResumoVenda>('vendas')
  const [criando, setCriando] = useState(false)
  const navegar = useNavigate()
  const abrir = (v: { id: string }) => void navegar(`/vendas/${v.id}`)
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setCriando(true)}>
            <Plus size={18} />
            Nova venda
          </Botao>
        }
      >
        Vendas
      </Titulo>
      <div className="mb-4 flex">
        <CampoBusca
          rotulo="Buscar por cliente, produto ou número"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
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
                celula: (v) => (
                  <>
                    {v.clienteNome}
                    <span className="block font-normal text-suave">
                      Venda {v.numero}, {v.descricao}
                    </span>
                  </>
                ),
              },
              { titulo: 'Data', soTelaGrande: true, celula: (v) => formatarData(v.data) },
              { titulo: 'Pagamento', soTelaGrande: true, celula: (v) => <Situacao venda={v} /> },
              {
                titulo: 'Total',
                direita: true,
                celula: (v) => (
                  <span className={`whitespace-nowrap ${v.canceladaEm ? 'text-suave line-through' : ''}`}>
                    {formatarReais(v.totalCentavos)}
                  </span>
                ),
              },
            ]}
          />
        ) : (
          <Vazio>{filtros.size ? 'Nenhuma venda encontrada.' : 'Nenhuma venda registrada ainda.'}</Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {criando && <NovaVenda fechar={() => setCriando(false)} aoCriar={abrir} />}
    </>
  )
}

function Situacao({ venda: { canceladaEm, andamento } }: { venda: ResumoVenda }) {
  if (canceladaEm) return <EtiquetaSituacao valor="cancelada" nomes={NOME_SITUACAO} />
  if (!andamento) return <span className="text-suave">Sem cobrança</span>
  const { pagas, parcelas } = andamento
  return (
    <>
      <EtiquetaSituacao valor={situacaoDe(andamento, hojeNoBrasil())} nomes={NOME_SITUACAO} />
      {parcelas > 1 && (
        <span className="block text-suave">
          {pagas} de {parcelas} pagas
        </span>
      )}
    </>
  )
}
