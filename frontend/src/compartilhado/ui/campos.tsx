import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react'

/** Nome do campo que a API recusou, para destacá-lo no formulário. */
export const ErroDoCampo = createContext<string | undefined>(undefined)
export const classeCampo =
  'w-full rounded-md border border-linha bg-white px-3 py-2 text-base aria-invalid:border-erro disabled:bg-fundo'

type PropsCampo = { rotulo: string; nome?: string; largura?: string; dica?: string }

function Moldura({
  rotulo,
  nome,
  largura = '',
  dica,
  children,
}: PropsCampo & { children: (a: object) => ReactNode }) {
  const id = useId()
  const invalido = useContext(ErroDoCampo) === nome && nome !== undefined
  return (
    <div className={largura}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {rotulo}
      </label>
      {children({ id, 'aria-invalid': invalido || undefined, className: classeCampo })}
      {dica && <p className="mt-1 text-xs text-suave">{dica}</p>}
    </div>
  )
}

export function Campo({
  rotulo,
  nome,
  largura,
  dica,
  mudar,
  ...p
}: PropsCampo & { mudar: (v: string) => void } & Omit<ComponentProps<'input'>, 'onChange'>) {
  return (
    <Moldura {...{ rotulo, nome, largura, dica }}>
      {(a) => <input {...p} {...a} onChange={(e) => mudar(e.target.value)} />}
    </Moldura>
  )
}

export function Texto({
  rotulo,
  nome,
  largura,
  mudar,
  ...p
}: PropsCampo & { mudar: (v: string) => void } & Omit<ComponentProps<'textarea'>, 'onChange'>) {
  return (
    <Moldura {...{ rotulo, nome, largura }}>
      {(a) => <textarea rows={3} {...p} {...a} onChange={(e) => mudar(e.target.value)} />}
    </Moldura>
  )
}

export function Selecao<T extends string>({
  rotulo,
  nome,
  largura,
  valor,
  opcoes,
  mudar,
  disabled,
}: PropsCampo & {
  valor: T
  opcoes: readonly (readonly [T, string])[]
  mudar: (v: T) => void
  disabled?: boolean
}) {
  return (
    <Moldura {...{ rotulo, nome, largura }}>
      {(a) => (
        <select {...a} value={valor} disabled={disabled} onChange={(e) => mudar(e.target.value as T)}>
          {opcoes.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      )}
    </Moldura>
  )
}

export function Marcador({
  rotulo,
  valor,
  mudar,
  disabled,
}: {
  rotulo: string
  valor: boolean
  mudar: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="flex min-h-10 items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-marca"
        checked={valor}
        disabled={disabled}
        onChange={(e) => mudar(e.target.checked)}
      />
      {rotulo}
    </label>
  )
}
