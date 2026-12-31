import { Plus, Trash2 } from 'lucide-react'
import { useContext } from 'react'
import { setoresDe } from '../../../../shared/dominio/setor'
import { campoDoItem } from '../../compartilhado/listaDigitada'
import { Botao, ErroDoCampo } from '../../compartilhado/ui'
import { CamposDaImpressora } from './CamposDaImpressora'
import { impressoraEmBranco, type ImpressoraDigitada } from './impressoraDigitada'

type Props = { impressoras: ImpressoraDigitada[]; mudar: (lista: ImpressoraDigitada[]) => void }

/** A lista de impressoras de um contrato novo. */
export function ImpressorasDoContrato({ impressoras, mudar }: Props) {
  const erro = useContext(ErroDoCampo)
  // Costumam ser várias do mesmo modelo. O valor não se repete: cada uma tem o seu.
  const adicionar = () => mudar([...impressoras, impressoraEmBranco(impressoras.at(-1)?.modelo)])
  const trocar = (nova: ImpressoraDigitada) =>
    mudar(impressoras.map((i) => (i.chave === nova.chave ? nova : i)))
  return (
    <section className="mt-6">
      <h3 className="mb-2 text-lg font-semibold">Impressoras</h3>
      <ul className="grid gap-3">
        {impressoras.map((impressora, indice) => (
          <li key={impressora.chave} className="rounded-lg border border-linha p-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="font-semibold">Impressora {indice + 1}</h4>
              <Botao
                variante="discreto"
                className="!px-2 !text-erro hover:!bg-red-50"
                aria-label={`Remover impressora ${indice + 1}`}
                onClick={() => mudar(impressoras.filter((i) => i !== impressora))}
              >
                <Trash2 size={16} />
                Remover
              </Botao>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ErroDoCampo value={campoDoItem('impressoras', erro, indice)}>
                <CamposDaImpressora valor={impressora} mudar={trocar} setores={setoresDe(impressoras)} />
              </ErroDoCampo>
            </div>
          </li>
        ))}
      </ul>
      {!impressoras.length && (
        <p className="text-suave">Sem impressoras. Você pode instalar depois, na página do contrato.</p>
      )}
      <Botao variante="secundario" className="mt-3" onClick={adicionar}>
        <Plus size={18} />
        Adicionar impressora
      </Botao>
    </section>
  )
}
