CREATE TABLE `vendas` (
	`id` text PRIMARY KEY NOT NULL,
	`numero` integer NOT NULL,
	`cliente_id` text,
	`itens` text NOT NULL,
	`desconto_centavos` integer NOT NULL,
	`data` text NOT NULL,
	`cancelada_em` text,
	`versao` integer NOT NULL,
	`busca` text NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`cliente_id`) REFERENCES `clientes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vendas_versao" CHECK(versao > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vendas_numero_unique` ON `vendas` (`numero`);--> statement-breakpoint
CREATE INDEX `vendas_cliente` ON `vendas` (`cliente_id`);--> statement-breakpoint
ALTER TABLE `cobrancas` ADD `venda_id` text REFERENCES vendas(id);--> statement-breakpoint
CREATE UNIQUE INDEX `cobrancas_venda` ON `cobrancas` (`venda_id`) WHERE status <> 'cancelada';--> statement-breakpoint
ALTER TABLE `produtos` ADD `preco_centavos` integer;