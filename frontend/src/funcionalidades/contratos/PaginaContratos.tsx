import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { proximoReajuste, type ResumoContrato } from '../../../../shared/dominio/contrato'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { Aviso, Botao, CampoBusca, Filtro, Paginacao, Tabela, Titulo, Vazio } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioContrato } from './FormularioContrato'

export function PaginaContratos() {
  const { data, error, filtros, filtrar } = useLista<ResumoContrato>('contratos')
  const [criando, setCriando] = useState(false)
  const navegar = useNavigate()
  const abrir = (c: { id: string }) => void navegar(`/contratos/${c.id}`)
  return (
    <>
      <Titulo
        acoes={
          <Botao onClick={() => setCriando(true)}>
            <Plus size={18} />
            Novo contrato
          </Botao>
        }
      >
        Contratos
      </Titulo>
      <div className="mb-4 flex flex-wrap gap-2">
        <CampoBusca
          rotulo="Buscar por cliente"
          valor={filtros.get('q') ?? ''}
          mudar={(v) => filtrar('q', v)}
        />
        <Filtro
          rotulo="Situação"
          valor={filtros.get('situacao') ?? ''}
          opcoes={[
            ['', 'Ativos'],
            ['encerrados', 'Encerrados'],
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
            abrir={abrir}
            colunas={[
              {
                titulo: 'Cliente',
                celula: (c) => (
                  <>
                    {c.clienteNome}
                    <span className="block font-normal text-suave">
                      Contrato {c.numero}, {c.modalidade === 'fixo' ? 'valor fixo' : 'por páginas'}
                    </span>
                  </>
                ),
              },
              {
                titulo: 'Impressoras',
                direita: true,
                soTelaGrande: true,
                celula: (c) => c.impressorasInstaladas,
              },
              { titulo: 'Valor mensal', direita: true, celula: (c) => <ValorMensal contrato={c} /> },
              { titulo: 'Reajuste', soTelaGrande: true, celula: (c) => <Reajuste contrato={c} /> },
            ]}
          />
        ) : (
          <Vazio>
            {filtros.size
              ? 'Nenhum contrato encontrado com estes filtros.'
              : 'Nenhum contrato cadastrado ainda.'}
          </Vazio>
        ))}
      {data && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
      {criando && <FormularioContrato fechar={() => setCriando(false)} aoSalvar={abrir} />}
    </>
  )
}

function ValorMensal({ contrato }: { contrato: ResumoContrato }) {
  return (
    <span className="whitespace-nowrap">
      {contrato.modalidade === 'paginas' && <span className="text-suave">mín. </span>}
      {formatarReais(contrato.valorMensalCentavos)}
    </span>
  )
}

function Reajuste({ contrato }: { contrato: ResumoContrato }) {
  if (contrato.encerradoEm) return <>Encerrado em {formatarData(contrato.encerradoEm)}</>
  const data = proximoReajuste(contrato)
  return data <= hojeNoBrasil() ? (
    <strong className="text-marca">Já pode reajustar</strong>
  ) : (
    <>{formatarData(data)}</>
  )
}
