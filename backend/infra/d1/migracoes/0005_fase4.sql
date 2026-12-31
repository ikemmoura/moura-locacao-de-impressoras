CREATE TABLE `manutencoes` (
	`id` text PRIMARY KEY NOT NULL,
	`numero` integer NOT NULL,
	`impressora_id` text NOT NULL,
	`instalacao_id` text,
	`problema` text NOT NULL,
	`aberta_em` text NOT NULL,
	`status` text NOT NULL,
	`concluida_em` text,
	`solucao` text,
	`custo_servico_centavos` integer,
	`motivo_cancelamento` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`impressora_id`) REFERENCES `impressoras`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`instalacao_id`) REFERENCES `contrato_impressoras`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `manutencoes_numero_unique` ON `manutencoes` (`numero`);--> statement-breakpoint
CREATE INDEX `manutencoes_impressora` ON `manutencoes` (`impressora_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `manutencoes_aberta` ON `manutencoes` (`impressora_id`) WHERE status = 'aberta';--> statement-breakpoint
CREATE TABLE `movimentos_estoque` (
	`id` text PRIMARY KEY NOT NULL,
	`ordem` integer NOT NULL,
	`produto_id` text NOT NULL,
	`tipo` text NOT NULL,
	`quantidade` integer NOT NULL,
	`custo_centavos` integer NOT NULL,
	`data` text NOT NULL,
	`impressora_id` text,
	`manutencao_id` text,
	`devolucao_de` text,
	`observacao` text,
	FOREIGN KEY (`produto_id`) REFERENCES `produtos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`impressora_id`) REFERENCES `impressoras`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`manutencao_id`) REFERENCES `manutencoes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `movimentos_estoque_devolucao_de_unique` ON `movimentos_estoque` (`devolucao_de`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_produto` ON `movimentos_estoque` (`produto_id`,`data`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_ordem` ON `movimentos_estoque` (`ordem`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_impressora` ON `movimentos_estoque` (`impressora_id`);--> statement-breakpoint
CREATE INDEX `movimentos_estoque_manutencao` ON `movimentos_estoque` (`manutencao_id`);--> statement-breakpoint
CREATE TABLE `produtos` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`chave` text NOT NULL,
	`categoria` text NOT NULL,
	`serve_em` text,
	`avisar_em` integer NOT NULL,
	`saldo` integer NOT NULL,
	`custo_centavos` integer NOT NULL,
	`observacoes` text,
	`ativo` integer NOT NULL,
	`busca` text NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	CONSTRAINT "produtos_saldo" CHECK(saldo >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `produtos_chave_unique` ON `produtos` (`chave`);