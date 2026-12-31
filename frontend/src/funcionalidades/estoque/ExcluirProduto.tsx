import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../compartilhado/api'
import { Aviso, Botao } from '../../compartilhado/ui'

export function ExcluirProduto({ produtoId, aoExcluir }: { produtoId: string; aoExcluir: () => void }) {
  const [confirmando, setConfirmando] = useState(false)
  const excluir = useMutation({
    mutationFn: () => api(`/estoque/${produtoId}/exclusao`, 'POST', {}),
    onSuccess: aoExcluir,
  })
  if (!confirmando)
    return (
      <Botao variante="discreto" className="mt-4 !px-0" onClick={() => setConfirmando(true)}>
        Excluir produto
      </Botao>
    )
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {excluir.error && <Aviso>{excluir.error.message}</Aviso>}
      <span className="mr-2">Excluir o produto e os seus movimentos?</span>
      <Botao variante="secundario" onClick={() => setConfirmando(false)}>
        Não
      </Botao>
      <Botao variante="secundario" disabled={excluir.isPending} onClick={() => excluir.mutate()}>
        Sim, excluir
      </Botao>
    </div>
  )
}
