import { useId } from 'react'
import { Campo } from '../../compartilhado/ui'

/** `setores`: os já usados, para sugerir. */
export function CampoDeSetor(p: { setores: string[]; valor: string; mudar: (setor: string) => void }) {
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
        {p.setores.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </>
  )
}
