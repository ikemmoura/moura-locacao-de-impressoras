import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { EntradaImpressora } from '../../../../shared/contratos/impressora'
import { NOME_STATUS, STATUS_IMPRESSORA, type Impressora } from '../../../../shared/dominio/impressora'
import { api } from '../../compartilhado/api'
import { usePode } from '../../compartilhado/sessao'
import { Campo, JanelaFormulario, Marcador, Selecao, Texto } from '../../compartilhado/ui'
import { lerNumeros, numerosParaTexto, type NumerosDigitados } from './numeros'

export const OPCOES_STATUS = STATUS_IMPRESSORA.map((s) => [s, NOME_STATUS[s]] as const)

export function FormularioImpressora({
  impressora,
  fechar,
}: {
  impressora?: Impressora
  fechar: () => void
}) {
  const [i, setI] = useState<EntradaImpressora>(
    impressora ?? { numeroSerie: '', marca: '', modelo: '', colorida: false, status: 'disponivel' },
  )
  const [numeros, setNumeros] = useState(() => numerosParaTexto(impressora))
  const numero = (nome: keyof NumerosDigitados) => ({
    nome,
    value: numeros[nome],
    mudar: (v: string) => setNumeros({ ...numeros, [nome]: v }),
  })
  const cache = useQueryClient()
  const pode = usePode('impressoras')
  const campo = (nome: keyof EntradaImpressora) => ({
    nome,
    value: (i[nome] as string) ?? '',
    mudar: (v: string) => setI({ ...i, [nome]: v }),
  })
  return (
    <JanelaFormulario
      titulo={impressora ? `${impressora.marca} ${impressora.modelo}` : 'Nova impressora'}
      fechar={fechar}
      podeSalvar={pode}
      salvar={async () => {
        const corpo = { ...i, ...lerNumeros(numeros, i.colorida ?? false) }
        await api(
          impressora ? `/impressoras/${impressora.id}` : '/impressoras',
          impressora ? 'PUT' : 'POST',
          corpo,
        )
        void cache.invalidateQueries({ queryKey: ['impressoras'] })
        void cache.invalidateQueries({ queryKey: ['painel'] })
        fechar()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Marca" {...campo('marca')} />
        <Campo rotulo="Modelo" {...campo('modelo')} />
        <Campo rotulo="Número de série" autoCapitalize="characters" {...campo('numeroSerie')} />
        <Campo rotulo="Patrimônio" dica="Código da sua etiqueta, se houver" {...campo('patrimonio')} />
        <Selecao
          rotulo="Status"
          nome="status"
          valor={i.status ?? 'disponivel'}
          opcoes={OPCOES_STATUS}
          mudar={(status) => setI({ ...i, status })}
        />
        <div className="self-end">
          <Marcador
            rotulo="Imprime colorido"
            valor={i.colorida ?? false}
            mudar={(colorida) => setI({ ...i, colorida })}
          />
        </div>
        <Campo rotulo="Contador inicial P&B" inputMode="numeric" {...numero('contadorPb')} />
        {i.colorida && (
          <Campo rotulo="Contador inicial colorido" inputMode="numeric" {...numero('contadorCor')} />
        )}
        <Campo rotulo="Data da compra" type="date" {...campo('dataCompra')} />
        <Campo rotulo="Valor da compra (R$)" inputMode="decimal" {...numero('valorCompraCentavos')} />
        <Texto rotulo="Observações" largura="sm:col-span-2" {...campo('observacoes')} />
      </div>
    </JanelaFormulario>
  )
}
