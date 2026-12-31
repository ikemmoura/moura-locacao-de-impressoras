import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ContratoDoMes, ResultadoGeracao } from '../../../../shared/contratos/respostas'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { api } from '../../compartilhado/api'
import { Aviso, Botao } from '../../compartilhado/ui'
import { resumirMes } from './resumoDoMes'

/** Gera de uma vez tudo o que está pronto. O que falta pode ser gerado depois. */
export function GerarCobrancas({
  contratos,
  competencia,
}: {
  contratos: ContratoDoMes[]
  competencia: string
}) {
  const cache = useQueryClient()
  const gerar = useMutation({
    mutationFn: () => api<ResultadoGeracao>('/cobrancas/geracao', 'POST', { competencia }),
    onSuccess: () => cache.invalidateQueries(),
  })
  const { prontas, totalCentavos, semContador } = resumirMes(contratos)
  return (
    <section
      aria-label="Gerar cobranças"
      className="mb-5 grid gap-3 rounded-lg border border-linha bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">
            {prontas ? `Pronto para cobrar: ${formatarReais(totalCentavos)}` : 'Nada pronto para gerar'}
          </p>
          {semContador > 0 && (
            <p className="text-suave">
              {semContador === 1
                ? 'Falta o contador de 1 impressora.'
                : `Faltam os contadores de ${semContador} impressoras.`}
              {prontas > 0 && ' Você pode gerar as outras e voltar depois.'}
            </p>
          )}
        </div>
        {prontas > 0 && (
          <Botao disabled={gerar.isPending} onClick={() => gerar.mutate()}>
            {gerar.isPending ? 'Gerando…' : prontas === 1 ? 'Gerar 1 cobrança' : `Gerar ${prontas} cobranças`}
          </Botao>
        )}
      </div>
      {gerar.error && <Aviso>{gerar.error.message}</Aviso>}
      {gerar.data && <Aviso tipo="info">Cobranças geradas: {gerar.data.geradas}</Aviso>}
    </section>
  )
}
