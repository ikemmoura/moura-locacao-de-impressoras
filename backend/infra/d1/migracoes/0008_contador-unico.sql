-- Um contador só: soma o que era separado em preto e branco e colorido.
UPDATE contrato_impressoras SET contador_inicial_pb = contador_inicial_pb + contador_inicial_cor,
  contador_final_pb = contador_final_pb + contador_final_cor, franquia_pb = franquia_pb + franquia_cor;--> statement-breakpoint
UPDATE leituras SET contador_pb = contador_pb + contador_cor;--> statement-breakpoint
ALTER TABLE contrato_impressoras DROP COLUMN contador_inicial_cor;--> statement-breakpoint
ALTER TABLE contrato_impressoras RENAME COLUMN contador_inicial_pb TO contador_inicial;--> statement-breakpoint
ALTER TABLE contrato_impressoras DROP COLUMN contador_final_cor;--> statement-breakpoint
ALTER TABLE contrato_impressoras RENAME COLUMN contador_final_pb TO contador_final;--> statement-breakpoint
ALTER TABLE contrato_impressoras DROP COLUMN franquia_cor;--> statement-breakpoint
ALTER TABLE contrato_impressoras RENAME COLUMN franquia_pb TO franquia;--> statement-breakpoint
ALTER TABLE contrato_impressoras DROP COLUMN preco_cor;--> statement-breakpoint
ALTER TABLE contrato_impressoras RENAME COLUMN preco_pb TO preco;--> statement-breakpoint
ALTER TABLE leituras DROP COLUMN contador_cor;--> statement-breakpoint
ALTER TABLE leituras RENAME COLUMN contador_pb TO contador;--> statement-breakpoint
-- O tipo de cobrança já está em cada impressora: quem tem franquia cobra por páginas.
ALTER TABLE contratos DROP COLUMN modalidade;
