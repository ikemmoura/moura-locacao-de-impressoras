import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import type { Impressora } from '../../../../shared/dominio/impressora'
import { disponiveis, nomeDoModelo, semSerie, type Modelo } from '../../../../shared/dominio/modelo'
import { api } from '../../compartilhado/api'
import { usePode } from '../../compartilhado/sessao'
import { Aviso, Botao, Paginacao, Status, Tabela, Termo, Titulo, Vazio, Voltar } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'
import { FormularioImpressora } from './FormularioImpressora'
import { FormularioModelo } from './FormularioModelo'

type Janela = 'editar' | 'identificar' | Impressora

export function PaginaModelo() {
  const { id = '' } = useParams()
  const { data: modelo, error } = useQuery({
    queryKey: ['modelos', id],
    queryFn: () => api<Modelo>(`/modelos/${id}`),
  })
  const [janela, setJanela] = useState<Janela>()
  const pode = usePode('impressoras')
  if (error) return <Aviso>{error.message}</Aviso>
  if (!modelo) return <p className="text-suave">Carregando…</p>
  const fechar = () => setJanela(undefined)
  return (
    <>
      <Voltar para="/impressoras">Impressoras</Voltar>
      <Titulo
        acoes={
          pode && (
            <Botao variante="secundario" onClick={() => setJanela('editar')}>
              Editar
            </Botao>
          )
        }
      >
        {nomeDoModelo(modelo)}
      </Titulo>
      <div className="grid gap-5">
        <Resumo modelo={modelo} />
        <Maquinas
          modelo={modelo}
          abrir={setJanela}
          identificar={pode ? () => setJanela('identificar') : undefined}
        />
      </div>
      {janela === 'editar' && <FormularioModelo modelo={modelo} fechar={fechar} />}
      {janela && janela !== 'editar' && (
        <FormularioImpressora
          modelo={modelo}
          impressora={janela === 'identificar' ? undefined : janela}
          fechar={fechar}
        />
      )}
    </>
  )
}

function Resumo({ modelo: m }: { modelo: Modelo }) {
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
        <Termo nome="Total">{m.quantidade}</Termo>
        <Termo nome="Disponíveis">{disponiveis(m)}</Termo>
        <Termo nome="Locadas">{m.contagem.locada}</Termo>
        <Termo nome="Em manutenção">{m.contagem.manutencao}</Termo>
        <Termo nome="Tipo">{m.colorida ? 'Colorida' : 'P&B'}</Termo>
        {m.contagem.baixada > 0 && <Termo nome="Baixadas, fora do total">{m.contagem.baixada}</Termo>}
      </dl>
      {m.observacoes && <p className="mt-4 whitespace-pre-wrap text-suave">{m.observacoes}</p>}
    </section>
  )
}

type PropsMaquinas = { modelo: Modelo; abrir: (i: Impressora) => void; identificar?: () => void }

function Maquinas({ modelo, abrir, identificar }: PropsMaquinas) {
  const { data, error, filtrar } = useLista<Impressora>(`modelos/${modelo.id}/impressoras`)
  const faltam = semSerie(modelo)
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Números de série</h2>
          {faltam > 0 && (
            <p className="text-suave">
              {faltam === 1 ? '1 disponível ainda sem número.' : `${faltam} disponíveis ainda sem número.`}
            </p>
          )}
        </div>
        {identificar && faltam > 0 && (
          <Botao variante="secundario" onClick={identificar}>
            Informar número de série
          </Botao>
        )}
      </div>
      {error && <Aviso>{error.message}</Aviso>}
      {data &&
        (data.itens.length ? (
          <>
            <Tabela
              itens={data.itens}
              abrir={abrir}
              colunas={[
                { titulo: 'Número de série', celula: (i) => i.numeroSerie },
                { titulo: 'Patrimônio', soTelaGrande: true, celula: (i) => i.patrimonio },
                { titulo: 'Status', celula: (i) => <Status valor={i.status} /> },
              ]}
            />
            <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />
          </>
        ) : (
          <Vazio>
            Nenhum ainda. O número é informado ao instalar a impressora em um contrato, ou aqui se ela
            precisar de conserto antes.
          </Vazio>
        ))}
    </section>
  )
}
