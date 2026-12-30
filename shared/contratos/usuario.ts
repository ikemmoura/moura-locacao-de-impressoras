import { z } from 'zod'
import { PAPEIS, type DadosUsuario } from '../dominio/usuario'
import { textoObrigatorio } from './campos'

export const esquemaUsuario = z.object({
  email: z
    .email('E-mail inválido')
    .max(200)
    .transform((v) => v.toLowerCase()),
  nome: textoObrigatorio('Informe o nome'),
  papel: z.enum(PAPEIS),
  ativo: z.boolean().default(true),
}) satisfies z.ZodType<DadosUsuario>

export type EntradaUsuario = z.input<typeof esquemaUsuario>
