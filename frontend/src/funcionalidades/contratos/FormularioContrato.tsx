import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ResumoCliente } from '../../../../shared/dominio/cliente'
import {
  MODALIDADES,
  NOME_MODALIDADE,
  type ContratoDetalhado,
  type Modalidade,
} from '../../../../shared/dominio/contrato'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api, ErroApi } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, EscolhaComBusca, JanelaFormulario, Selecao, Texto } from '../../compartilhado/ui'
import { condicoesParaTexto, lerCondicoes, type CondicoesDigitadas } from './condicoes'
import { mesesParaComecar, mesSugerido } from './primeiraCobranca'

type Props = {
  contrato?: ContratoDetalhado
  fechar: () => void
  aoSalvar?: (contrato: ContratoDetalhado) => void
}

export function FormularioContrato({ contrato, fechar, aoSalvar }: Props) {
  const hoje = hojeNoBrasil()
  const cache = useQueryClient()
  const [cliente, setCliente] = useState<ResumoCliente>()
  const [modalidade, setModalidade] = useState<Modalidade>(contrato?.modalidade ?? 'fixo')
  const [inicio, setInicio] = useState(contrato?.inicio ?? hoje)
  const [primeiraCompetencia, setPrimeira] = useState(mesSugerido(inicio, hoje))
  const [vigenciaAte, setVigencia] = useState(contrato?.vigenciaAte ?? '')
  const [diaVencimento, setDia] = useState(String(contrato?.diaVencimento ?? 10))
  const [observacoes, setObservacoes] = useState(contrato?.observacoes ?? '')
  const [condicoes, setCondicoes] = useState(() => condicoesParaTexto(contrato?.paginas ?? null))

  async function salvar() {
    const termos = {
      vigenciaAte,
      diaVencimento: lerCampo(
        diaVencimento,
        lerInteiro,
        'diaVencimento',
        'O dia do vencimento vai de 1 a 31',
      ),
      paginas: modalidade === 'paginas' ? lerCondicoes(condicoes) : null,
      observacoes,
    }
    if (!contrato && !cliente) throw new ErroApi('Escolha o cliente', 400, 'clienteId')
    const salvo = contrato
      ? await api<ContratoDetalhado>(`/contratos/${contrato.id}`, 'PUT', termos)
      : await api<ContratoDetalhado>('/contratos', 'POST', {
          ...termos,
          clienteId: cliente!.id,
          modalidade,
          inicio,
          primeiraCompetencia,
        })
    void cache.invalidateQueries()
    fechar()
    aoSalvar?.(salvo)
  }

  return (
    <JanelaFormulario
      titulo={contrato ? `Contrato ${contrato.numero}` : 'Novo contrato'}
      fechar={fechar}
      salvar={salvar}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {!contrato && (
          <>
            <div className="sm:col-span-2">
              <EscolhaComBusca<ResumoCliente>
                rotulo="Cliente"
                nome="clienteId"
                rota="/clientes"
                descrever={(c) => c.nome}
                escolhido={cliente}
                escolher={setCliente}
              />
            </div>
            <Selecao
              rotulo="Tipo de contrato"
              nome="modalidade"
              valor={modalidade}
              opcoes={MODALIDADES.map((m) => [m, NOME_MODALIDADE[m]] as const)}
              mudar={setModalidade}
            />
            <Campo
              rotulo="Início"
              nome="inicio"
              type="date"
              value={inicio}
              mudar={(v) => {
                setInicio(v)
                setPrimeira(mesSugerido(v, hoje))
              }}
            />
            <Selecao
              rotulo="Cobrar pelo sistema a partir de"
              nome="primeiraCompetencia"
              valor={primeiraCompetencia}
              opcoes={mesesParaComecar(inicio, hoje)}
              mudar={setPrimeira}
            />
          </>
        )}
        <Campo
          rotulo="Vigência até"
          nome="vigenciaAte"
          type="date"
          dica="Opcional"
          value={vigenciaAte}
          mudar={setVigencia}
        />
        <Campo
          rotulo="Dia do vencimento"
          nome="diaVencimento"
          inputMode="numeric"
          dica="Do mês seguinte ao cobrado"
          value={diaVencimento}
          mudar={setDia}
        />
      </div>
      {modalidade === 'paginas' && <CamposDePaginas valores={condicoes} mudar={setCondicoes} />}
      <div className="mt-4">
        <Texto rotulo="Observações" value={observacoes} mudar={setObservacoes} />
      </div>
    </JanelaFormulario>
  )
}

const CAMPOS_DE_PAGINAS: { chave: keyof CondicoesDigitadas; rotulo: string; largura?: string }[] = [
  { chave: 'valorMinimoCentavos', rotulo: 'Valor mínimo mensal (R$)', largura: 'sm:col-span-2' },
  { chave: 'franquiaPb', rotulo: 'Páginas P&B incluídas' },
  { chave: 'precoPb', rotulo: 'Página P&B excedente (R$)' },
  { chave: 'franquiaCor', rotulo: 'Páginas coloridas incluídas' },
  { chave: 'precoCor', rotulo: 'Página colorida excedente (R$)' },
]

function CamposDePaginas({
  valores,
  mudar,
}: {
  valores: CondicoesDigitadas
  mudar: (v: CondicoesDigitadas) => void
}) {
  return (
    <section className="mt-6">
      <h3 className="font-semibold">Franquia</h3>
      <p className="mb-3 text-sm text-suave">
        Vale para o contrato todo: as páginas de todas as impressoras são somadas.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {CAMPOS_DE_PAGINAS.map(({ chave, rotulo, largura }) => (
          <Campo
            key={chave}
            rotulo={rotulo}
            largura={largura}
            nome={`paginas.${chave}`}
            inputMode="decimal"
            value={valores[chave]}
            mudar={(v) => mudar({ ...valores, [chave]: v })}
          />
        ))}
      </div>
    </section>
  )
}
