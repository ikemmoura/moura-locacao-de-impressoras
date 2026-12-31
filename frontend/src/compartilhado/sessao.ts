import { createContext, useContext } from 'react'
import type { Usuario } from '../../../shared/dominio/usuario'

export const ContextoUsuario = createContext<Usuario | null>(null)
export const useUsuario = () => useContext(ContextoUsuario)!
