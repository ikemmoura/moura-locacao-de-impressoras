export class ErroApi extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly campo?: string,
  ) {
    super(message)
  }
}

export async function api<T>(
  rota: string,
  metodo: 'GET' | 'POST' | 'PUT' = 'GET',
  corpo?: unknown,
): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${rota}`, {
      method: metodo,
      headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      // Sessão expirada: o Access responde com redirecionamento para a tela de login.
      redirect: 'manual',
    })
  } catch {
    throw new ErroApi('Sem conexão. Verifique a internet e tente de novo.', 0)
  }
  if (r.type === 'opaqueredirect')
    throw new ErroApi('Sua sessão expirou. Recarregue a página para entrar.', 401)
  const dados = await r.json().catch(() => null)
  if (!r.ok) throw new ErroApi(dados?.erro ?? `Erro ${r.status}. Tente novamente.`, r.status, dados?.campo)
  return dados as T
}
