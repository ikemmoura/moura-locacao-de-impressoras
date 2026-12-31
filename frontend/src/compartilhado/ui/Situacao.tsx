const COR = {
  aberta: 'bg-seta',
  atrasada: 'bg-erro',
  paga: 'bg-fita-verde',
  pronta: 'bg-fita-laranja',
  entregue: 'bg-fita-verde',
  cancelada: 'bg-slate-400',
}

/** De uma cobrança, conta ou ordem de serviço. */
export function EtiquetaSituacao<T extends keyof typeof COR>({
  valor,
  nomes,
}: {
  valor: T
  nomes: Record<T, string>
}) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`size-2 rounded-full ${COR[valor]}`} />
      {nomes[valor]}
    </span>
  )
}
