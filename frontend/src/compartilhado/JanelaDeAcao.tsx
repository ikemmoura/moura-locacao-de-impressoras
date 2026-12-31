import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { JanelaFormulario } from './ui'

type Props = {
  titulo: string
  botao: string
  fechar: () => void
  enviar: () => Promise<unknown>
  children: ReactNode
}

/** Janela que envia uma ação e atualiza as telas. */
export function JanelaDeAcao({ titulo, botao, fechar, enviar, children }: Props) {
  const cache = useQueryClient()
  async function salvar() {
    await enviar()
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario
      titulo={titulo}
      textoSalvar={botao}
      textoFechar="Fechar"
      fechar={fechar}
      salvar={salvar}
    >
      {children}
    </JanelaFormulario>
  )
}
