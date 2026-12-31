import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Modelo } from '../../../../shared/dominio/modelo'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario, MaisOpcoes, Texto } from '../../compartilhado/ui'

export function FormularioModelo({ modelo, fechar }: { modelo?: Modelo; fechar: () => void }) {
  const cache = useQueryClient()
  const [digitado, setDigitado] = useState({
    marca: modelo?.marca ?? '',
    modelo: modelo?.modelo ?? '',
    quantidade: String(modelo?.quantidade ?? ''),
    observacoes: modelo?.observacoes ?? '',
  })
  const campo = (nome: keyof typeof digitado) => ({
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
          largura="sm:col-span-2"
          inputMode="numeric"
          dica="Todas que você tem, inclusive as que estão nos clientes"
          {...campo('quantidade')}
        />
      </div>
      <p className="mt-4 text-sm text-suave">
        {modelo
          ? 'Vendeu ou descartou alguma? Diminua a quantidade.'
          : 'O número de série de cada uma você informa no contrato.'}
      </p>
      <MaisOpcoes campos={['observacoes']} aberto={Boolean(modelo?.observacoes)}>
        <Texto rotulo="Observações" {...campo('observacoes')} />
      </MaisOpcoes>
    </JanelaFormulario>
  )
}
