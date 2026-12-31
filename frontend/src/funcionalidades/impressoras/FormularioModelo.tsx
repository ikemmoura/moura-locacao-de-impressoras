import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Modelo } from '../../../../shared/dominio/modelo'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario, Marcador, Texto } from '../../compartilhado/ui'

export function FormularioModelo({ modelo, fechar }: { modelo?: Modelo; fechar: () => void }) {
  const cache = useQueryClient()
  const [digitado, setDigitado] = useState({
    marca: modelo?.marca ?? '',
    modelo: modelo?.modelo ?? '',
    quantidade: String(modelo?.quantidade ?? ''),
    observacoes: modelo?.observacoes ?? '',
    colorida: modelo?.colorida ?? false,
  })
  const campo = (nome: 'marca' | 'modelo' | 'quantidade' | 'observacoes') => ({
    nome,
    value: digitado[nome],
    mudar: (v: string) => setDigitado({ ...digitado, [nome]: v }),
  })

  async function salvar() {
    const quantidade = lerCampo(
      digitado.quantidade,
      lerInteiro,
      'quantidade',
      'Informe a quantidade, só com números',
    )
    const dados = { ...digitado, quantidade }
    await (modelo ? api(`/modelos/${modelo.id}`, 'PUT', dados) : api('/modelos', 'POST', dados))
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo={modelo ? 'Editar modelo' : 'Novo modelo'} fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Marca" placeholder="HP" {...campo('marca')} />
        <Campo rotulo="Modelo" placeholder="M402" {...campo('modelo')} />
        <Campo
          rotulo="Quantidade"
          inputMode="numeric"
          dica="Todas que você tem, inclusive as que estão nos clientes"
          {...campo('quantidade')}
        />
        <div className="sm:pt-6">
          <Marcador
            rotulo="Imprime colorido"
            valor={digitado.colorida}
            mudar={(colorida) => setDigitado({ ...digitado, colorida })}
          />
        </div>
        <Texto rotulo="Observações" largura="sm:col-span-2" {...campo('observacoes')} />
      </div>
      {!modelo && (
        <p className="mt-4 text-sm text-suave">
          O número de série de cada uma você informa ao instalar no contrato.
        </p>
      )}
    </JanelaFormulario>
  )
}
