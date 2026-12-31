import { z } from 'zod'
import type { DadosModelo } from '../dominio/modelo'
import { inteiro, textoObrigatorio, textoOpcional } from './campos'

export const esquemaModelo = z.object({
  marca: textoObrigatorio('Informe a marca', 60),
  modelo: textoObrigatorio('Informe o modelo', 100),
  quantidade: inteiro('Quantidade', 100_000),
  observacoes: textoOpcional(2000),
}) satisfies z.ZodType<DadosModelo>
