import type { CondicoesPaginas, Modalidade } from '../../../../shared/dominio/contrato'
import { Campo } from '../../compartilhado/ui'
import type { CondicoesDigitadas } from './condicoes'

const CAMPOS_DA_FRANQUIA: { chave: keyof CondicoesPaginas; rotulo: string }[] = [
  { chave: 'franquiaPb', rotulo: 'Páginas P&B incluídas' },
  { chave: 'precoPb', rotulo: 'Página P&B excedente (R$)' },
  { chave: 'franquiaCor', rotulo: 'Páginas coloridas incluídas' },
  { chave: 'precoCor', rotulo: 'Página colorida excedente (R$)' },
]

/** Quanto custa esta impressora: o valor fixo ou, por páginas, o mínimo e a franquia dela. */
export function CamposDeCondicoes(p: {
  modalidade: Modalidade
  valores: CondicoesDigitadas
  mudar: (v: CondicoesDigitadas) => void
}) {
  const campo = (chave: keyof CondicoesDigitadas) => ({
    inputMode: 'decimal' as const,
    value: p.valores[chave],
    mudar: (v: string) => p.mudar({ ...p.valores, [chave]: v }),
  })
  const porPaginas = p.modalidade === 'paginas'
  return (
    <>
      <Campo
        rotulo={porPaginas ? 'Valor mínimo mensal (R$)' : 'Valor mensal (R$)'}
        nome="valorMensalCentavos"
        largura={porPaginas ? 'sm:col-span-2' : undefined}
        dica="Só desta impressora"
        {...campo('valor')}
      />
      {porPaginas &&
        CAMPOS_DA_FRANQUIA.map(({ chave, rotulo }) => (
          <Campo key={chave} rotulo={rotulo} nome={`paginas.${chave}`} {...campo(chave)} />
        ))}
    </>
  )
}
