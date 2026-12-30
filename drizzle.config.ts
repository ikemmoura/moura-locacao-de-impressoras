import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './backend/infra/d1/tabelas.ts',
  out: './backend/infra/d1/migracoes',
})
