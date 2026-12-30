import { z } from 'zod'
import { MAX_LINHAS_IMPORTACAO } from '../dominio/importacao'

export const esquemaLote = <T extends z.ZodType>(linha: T) =>
  z.object({
    linhas: z
      .array(linha)
      .min(1, 'Nenhuma linha para importar')
      .max(MAX_LINHAS_IMPORTACAO, `Importe até ${MAX_LINHAS_IMPORTACAO} linhas por vez`),
  })
