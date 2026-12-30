export type TipoErro =
  'invalido' | 'nao-autenticado' | 'sem-permissao' | 'nao-encontrado' | 'conflito' | 'indisponivel'

/** Falha prevista, com mensagem que pode ser mostrada ao usuário. */
export class ErroAplicacao extends Error {
  constructor(
    readonly tipo: TipoErro,
    mensagem: string,
    readonly campo?: string,
  ) {
    super(mensagem)
  }
}
