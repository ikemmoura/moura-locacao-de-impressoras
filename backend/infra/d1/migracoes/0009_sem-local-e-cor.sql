-- O SQLite não apaga uma coluna com chave estrangeira: a tabela é refeita sem o local.
-- Leituras, cobranças e manutenções apontam para ela, então os dados saem e voltam na mesma transação.
PRAGMA defer_foreign_keys = ON;--> statement-breakpoint
CREATE TABLE copia_contrato_impressoras AS SELECT * FROM contrato_impressoras;--> statement-breakpoint
DROP TABLE contrato_impressoras;--> statement-breakpoint
CREATE TABLE `contrato_impressoras` (
	`id` text PRIMARY KEY NOT NULL,
	`contrato_id` text NOT NULL,
	`impressora_id` text NOT NULL,
	`valor_mensal_centavos` integer NOT NULL,
	`instalada_em` text NOT NULL,
	`contador_inicial` integer NOT NULL,
	`retirada_em` text,
	`contador_final` integer,
	`setor` text,
	`franquia` integer,
	`preco` integer,
	FOREIGN KEY (`contrato_id`) REFERENCES `contratos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`impressora_id`) REFERENCES `impressoras`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO contrato_impressoras (id, contrato_id, impressora_id, valor_mensal_centavos, instalada_em,
  contador_inicial, retirada_em, contador_final, setor, franquia, preco)
SELECT id, contrato_id, impressora_id, valor_mensal_centavos, instalada_em,
  contador_inicial, retirada_em, contador_final, setor, franquia, preco
FROM copia_contrato_impressoras;--> statement-breakpoint
DROP TABLE copia_contrato_impressoras;--> statement-breakpoint
CREATE INDEX `contrato_impressoras_contrato` ON `contrato_impressoras` (`contrato_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `contrato_impressoras_instalada` ON `contrato_impressoras` (`impressora_id`) WHERE retirada_em IS NULL;--> statement-breakpoint
ALTER TABLE `modelos` DROP COLUMN `colorida`;
