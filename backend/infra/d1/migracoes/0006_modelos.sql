CREATE TABLE `modelos` (
	`id` text PRIMARY KEY NOT NULL,
	`marca` text NOT NULL,
	`modelo` text NOT NULL,
	`chave` text NOT NULL,
	`colorida` integer NOT NULL,
	`adquiridas` integer NOT NULL,
	`observacoes` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `modelos_chave_unique` ON `modelos` (`chave`);--> statement-breakpoint
ALTER TABLE `impressoras` ADD `modelo_id` text REFERENCES modelos(id);--> statement-breakpoint
-- As impressoras já cadastradas viram modelos, com a quantidade de cada um.
INSERT INTO modelos (id, marca, modelo, chave, colorida, adquiridas)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-8'
    || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
  min(marca), min(modelo), lower(marca || ' ' || modelo), max(colorida), count(*)
FROM impressoras GROUP BY lower(marca || ' ' || modelo);--> statement-breakpoint
UPDATE impressoras SET busca = lower(numero_serie || ' ' || coalesce(patrimonio, '')),
  modelo_id = (SELECT m.id FROM modelos m WHERE m.chave = lower(impressoras.marca || ' ' || impressoras.modelo));--> statement-breakpoint
CREATE INDEX `impressoras_modelo` ON `impressoras` (`modelo_id`);--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `marca`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `modelo`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `colorida`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `contador_pb`;--> statement-breakpoint
ALTER TABLE `impressoras` DROP COLUMN `contador_cor`;