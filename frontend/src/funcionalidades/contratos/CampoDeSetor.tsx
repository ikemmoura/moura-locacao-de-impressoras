import { useId } from 'react'
import type { ContratoDetalhado } from '../../../../shared/dominio/contrato'
import { setoresDe } from '../../../../shared/dominio/setor'
import { Campo } from '../../compartilhado/ui'

/** Sugere os setores que o contrato já tem. */
export function CampoDeSetor(p: {
  contrato: ContratoDetalhado
  valor: string
  mudar: (setor: string) => void
}) {
  const sugestoes = useId()
  return (
    <>
      <Campo
        rotulo="Setor"
        nome="setor"
        dica="Opcional. Exemplo: Educação"
        list={sugestoes}
        autoComplete="off"
        value={p.valor}
        mudar={p.mudar}
      />
      <datalist id={sugestoes}>
        {setoresDe(p.contrato.instalacoes).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </>
  )
}
