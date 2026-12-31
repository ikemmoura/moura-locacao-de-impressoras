CREATE TABLE `ordens` (
	`id` text PRIMARY KEY NOT NULL,
	`numero` integer NOT NULL,
	`cliente_id` text NOT NULL,
	`equipamento` text NOT NULL,
	`numero_serie` text,
	`defeito` text NOT NULL,
	`observacoes` text,
	`servico` text,
	`pecas` text NOT NULL,
	`mao_de_obra_centavos` integer NOT NULL,
	`status` text NOT NULL,
	`aberta_em` text NOT NULL,
	`entregue_em` text,
	`versao` integer NOT NULL,
	`busca` text NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`cliente_id`) REFERENCES `clientes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ordens_versao" CHECK(versao > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ordens_numero_unique` ON `ordens` (`numero`);--> statement-breakpoint
CREATE INDEX `ordens_status` ON `ordens` (`status`);--> statement-breakpoint
CREATE INDEX `ordens_cliente` ON `ordens` (`cliente_id`);--> statement-breakpoint
-- O SQLite não torna uma coluna opcional: a tabela é refeita, e as cobranças saem e voltam na mesma transação.
PRAGMA defer_foreign_keys = ON;--> statement-breakpoint
CREATE TABLE copia_cobrancas AS SELECT * FROM cobrancas;--> statement-breakpoint
DROP TABLE cobrancas;--> statement-breakpoint
CREATE TABLE `cobrancas` (
	`id` text PRIMARY KEY NOT NULL,
	`contrato_id` text,
	`ordem_id` text,
	`competencia` text,
	`vencimento` text NOT NULL,
	`total_centavos` integer NOT NULL,
	`status` text NOT NULL,
	`itens` text NOT NULL,
	`pago_em` text,
	`valor_pago_centavos` integer,
	`forma_pagamento` text,
	`motivo_cancelamento` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`contrato_id`) REFERENCES `contratos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ordem_id`) REFERENCES `ordens`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO cobrancas (id, contrato_id, competencia, vencimento, total_centavos, status, itens, pago_em, valor_pago_centavos,
  forma_pagamento, motivo_cancelamento, criado_em)
SELECT id, contrato_id, competencia, vencimento, total_centavos, status, itens, pago_em, valor_pago_centavos,
  forma_pagamento, motivo_cancelamento, criado_em
FROM copia_cobrancas;--> statement-breakpoint
DROP TABLE copia_cobrancas;--> statement-breakpoint
CREATE INDEX `cobrancas_vencimento` ON `cobrancas` (`status`,`vencimento`);--> statement-breakpoint
CREATE INDEX `cobrancas_contrato` ON `cobrancas` (`contrato_id`,`competencia`);--> statement-breakpoint
CREATE UNIQUE INDEX `cobrancas_ordem` ON `cobrancas` (`ordem_id`) WHERE status <> 'cancelada';--> statement-breakpoint
ALTER TABLE `movimentos_estoque` ADD `origem` text;