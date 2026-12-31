-- A baixa passa a ser só diminuir a quantidade: as já baixadas saem do total.
ALTER TABLE `modelos` RENAME COLUMN `adquiridas` TO `quantidade`;--> statement-breakpoint
UPDATE modelos SET quantidade = quantidade
  - (SELECT count(*) FROM impressoras i WHERE i.modelo_id = modelos.id AND i.status = 'baixada');--> statement-breakpoint
-- As observações de cada impressora, e quais foram baixadas, passam para as do modelo.
UPDATE modelos SET observacoes = concat_ws(char(10), nullif(observacoes, ''), (
  SELECT group_concat('Série ' || i.numero_serie || ': '
    || concat_ws('. ', iif(i.status = 'baixada', 'baixada', NULL), nullif(i.observacoes, '')), char(10))
  FROM impressoras i
  WHERE i.modelo_id = modelos.id AND (i.status = 'baixada' OR nullif(i.observacoes, '') IS NOT NULL)))
WHERE EXISTS (SELECT 1 FROM impressoras i
  WHERE i.modelo_id = modelos.id AND (i.status = 'baixada' OR nullif(i.observacoes, '') IS NOT NULL));--> statement-breakpoint
DROP INDEX `impressoras_status`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `patrimonio`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `status`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `data_compra`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `valor_compra_centavos`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `observacoes`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `busca`;
