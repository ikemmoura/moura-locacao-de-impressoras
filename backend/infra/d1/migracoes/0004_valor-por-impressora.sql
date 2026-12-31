ALTER TABLE `contrato_impressoras` ADD `franquia_pb` integer;--> statement-breakpoint
ALTER TABLE `contrato_impressoras` ADD `franquia_cor` integer;--> statement-breakpoint
ALTER TABLE `contrato_impressoras` ADD `preco_pb` integer;--> statement-breakpoint
ALTER TABLE `contrato_impressoras` ADD `preco_cor` integer;--> statement-breakpoint
-- A primeira impressora herda o mínimo e a franquia do contrato; as demais, só os preços. Assim o mínimo não se multiplica.
UPDATE contrato_impressoras SET (franquia_pb, franquia_cor, preco_pb, preco_cor) =
  (SELECT 0, 0, c.preco_pb, c.preco_cor FROM contratos c WHERE c.id = contrato_id)
WHERE contrato_id IN (SELECT id FROM contratos WHERE modalidade = 'paginas');--> statement-breakpoint
UPDATE contrato_impressoras SET (valor_mensal_centavos, franquia_pb, franquia_cor) =
  (SELECT c.valor_minimo_centavos, c.franquia_pb, c.franquia_cor FROM contratos c WHERE c.id = contrato_id)
WHERE franquia_pb IS NOT NULL AND id = (
  SELECT x.id FROM contrato_impressoras x WHERE x.contrato_id = contrato_impressoras.contrato_id
  ORDER BY x.retirada_em IS NOT NULL, x.instalada_em, x.id LIMIT 1);--> statement-breakpoint
ALTER TABLE `contratos` DROP COLUMN `valor_minimo_centavos`;--> statement-breakpoint
ALTER TABLE `contratos` DROP COLUMN `franquia_pb`;--> statement-breakpoint
ALTER TABLE `contratos` DROP COLUMN `franquia_cor`;--> statement-breakpoint
ALTER TABLE `contratos` DROP COLUMN `preco_pb`;--> statement-breakpoint
ALTER TABLE `contratos` DROP COLUMN `preco_cor`;