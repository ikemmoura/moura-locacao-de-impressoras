import type { ComponentProps } from 'react'

const VARIANTES = {
  primario: 'bg-marca text-white hover:bg-marca-forte',
  secundario: 'border border-linha bg-white hover:bg-fundo',
  discreto: 'text-marca hover:bg-marca-clara',
}
export const classeBotao = (v: keyof typeof VARIANTES = 'primario') =>
  `inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-base font-semibold disabled:opacity-50 ${VARIANTES[v]}`

export function Botao({
  variante,
  className = '',
  type = 'button',
  ...p
}: ComponentProps<'button'> & { variante?: keyof typeof VARIANTES }) {
  return <button type={type} className={`${classeBotao(variante)} ${className}`} {...p} />
}
