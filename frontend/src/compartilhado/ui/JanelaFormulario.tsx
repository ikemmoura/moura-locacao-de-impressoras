import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ErroApi } from '../api'
import { Botao } from './Botao'
import { ErroDoCampo } from './campos'
import { Aviso } from './Pagina'

/** Janela com formulário. `salvar` lança erro para manter a janela aberta com a mensagem. */
export function JanelaFormulario({
  titulo,
  fechar,
  salvar,
  podeSalvar = true,
  textoSalvar = 'Salvar',
  textoFechar = 'Cancelar',
  children,
}: {
  titulo: string
  fechar: () => void
  salvar: () => Promise<void>
  podeSalvar?: boolean
  textoSalvar?: string
  textoFechar?: string
  children: ReactNode
}) {
  const [erro, setErro] = useState<{ mensagem: string; campo?: string }>()
  const [salvando, setSalvando] = useState(false)
  async function enviar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErro(undefined)
    try {
      await salvar()
    } catch (x) {
      setErro({ mensagem: (x as Error).message, campo: x instanceof ErroApi ? x.campo : undefined })
      setSalvando(false)
    }
  }
  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && !salvando && fechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-marca-noite/50" />
        <Dialog.Content
          aria-describedby={undefined}
          onPointerDownOutside={(e) => e.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col rounded-t-xl bg-white shadow-xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(46rem,94vw)] sm:-translate-1/2 sm:rounded-xl"
        >
          <div className="flex items-center justify-between border-b border-linha py-3 pr-3 pl-5">
            <Dialog.Title className="text-lg font-semibold">{titulo}</Dialog.Title>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-10 place-items-center rounded-md hover:bg-fundo"
            >
              <X size={20} />
            </Dialog.Close>
          </div>
          <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <fieldset disabled={!podeSalvar || salvando}>
                <ErroDoCampo value={erro?.campo}>{children}</ErroDoCampo>
              </fieldset>
            </div>
            <div className="border-t border-linha px-5 py-3">
              {erro && (
                <div className="mb-3">
                  <Aviso>{erro.mensagem}</Aviso>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Botao variante="secundario" onClick={fechar} disabled={salvando}>
                  {podeSalvar ? textoFechar : 'Fechar'}
                </Botao>
                {podeSalvar && (
                  <Botao type="submit" disabled={salvando}>
                    {salvando ? 'Salvando…' : textoSalvar}
                  </Botao>
                )}
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
