import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { formatarCompetencia } from '../../../../shared/dominio/data'
import { NOME_CATEGORIA, type DespesaFixa } from '../../../../shared/dominio/despesa'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { FormularioDespesaFixa } from './FormularioDespesaFixa'

export function PaginaDespesasFixas() {
  const { data, error } = useQuery({
    queryKey: ['despesas-fixas'],
    queryFn: () => api<DespesaFixa[]>('/despesas-fixas'),
  })
  const [aberta, setAberta] = useState<DespesaFixa | 'nova'>()
  return (
    <>
      <Link to="/despesas" className="mb-3 inline-flex items-center gap-1 text-marca hover:underline">
        <ArrowLeft size={18} />
        Despesas
      </Link>
      <Titulo
        acoes={
          <Botao onClick={() => setAberta('nova')}>
            <Plus size={18} />
            Nova despesa fixa
          </Botao>
        }
      >
        Despesas fixas
      </Titulo>
      {error && <Aviso>{error.message}</Aviso>}
      {data?.length === 0 && (
        <Vazio>
          Cadastre o que se repete todo mês, como aluguel, água e luz. As contas são lançadas sozinhas.
        </Vazio>
      )}
      {data && data.length > 0 && (
        <>
          <Tabela itens={data} abrir={setAberta} colunas={COLUNAS} />
          <TotalMensal despesas={data} />
        </>
      )}
      {aberta && (
        <FormularioDespesaFixa
          despesa={aberta === 'nova' ? undefined : aberta}
          fechar={() => setAberta(undefined)}
        />
      )}
    </>
  )
}

const COLUNAS = [
  {
    titulo: 'Despesa',
    celula: (d: DespesaFixa) => (
      <>
        {d.descricao}
        <span className="block font-normal text-suave">
          {d.ativa ? NOME_CATEGORIA[d.categoria] : 'Desativada'}
          {d.ativa && d.fim && `, até ${formatarCompetencia(d.fim)}`}
        </span>
      </>
    ),
  },
  { titulo: 'Vence', celula: (d: DespesaFixa) => <>Dia {d.diaVencimento}</> },
  {
    titulo: 'Valor',
    direita: true,
    celula: (d: DespesaFixa) => (
      <span className="whitespace-nowrap">
        {formatarReais(d.valorCentavos)}
        {d.valorVaria && <span className="block text-sm text-suave">previsto</span>}
      </span>
    ),
  },
]

function TotalMensal({ despesas }: { despesas: DespesaFixa[] }) {
  const total = despesas.filter((d) => d.ativa).reduce((soma, d) => soma + d.valorCentavos, 0)
  return (
    <p className="mt-3 text-right">
      Total por mês: <strong className="tabular-nums">{formatarReais(total)}</strong>
    </p>
  )
}
