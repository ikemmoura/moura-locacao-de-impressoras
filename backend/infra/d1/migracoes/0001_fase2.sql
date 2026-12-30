CREATE TABLE `cobrancas` (
	`id` text PRIMARY KEY NOT NULL,
	`contrato_id` text NOT NULL,
	`competencia` text NOT NULL,
	`vencimento` text NOT NULL,
	`total_centavos` integer NOT NULL,
	`status` text NOT NULL,
	`itens` text NOT NULL,
	`pago_em` text,
	`valor_pago_centavos` integer,
	`forma_pagamento` text,
	`motivo_cancelamento` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`contrato_id`) REFERENCES `contratos`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `cobrancas_vencimento` ON `cobrancas` (`status`,`vencimento`);--> statement-breakpoint
CREATE UNIQUE INDEX `cobrancas_contrato_competencia` ON `cobrancas` (`contrato_id`,`competencia`) WHERE status <> 'cancelada';--> statement-breakpoint
CREATE TABLE `contrato_impressoras` (
	`id` text PRIMARY KEY NOT NULL,
	`contrato_id` text NOT NULL,
	`impressora_id` text NOT NULL,
	`endereco_id` text,
	`valor_mensal_centavos` integer NOT NULL,
	`instalada_em` text NOT NULL,
	`contador_inicial_pb` integer NOT NULL,
	`contador_inicial_cor` integer NOT NULL,
	`retirada_em` text,
	`contador_final_pb` integer,
	`contador_final_cor` integer,
	FOREIGN KEY (`contrato_id`) REFERENCES `contratos`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`impressora_id`) REFERENCES `impressoras`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`endereco_id`) REFERENCES `cliente_enderecos`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `contrato_impressoras_contrato` ON `contrato_impressoras` (`contrato_id`);--> statement-breakpoint
CREATE INDEX `contrato_impressoras_endereco` ON `contrato_impressoras` (`endereco_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `contrato_impressoras_instalada` ON `contrato_impressoras` (`impressora_id`) WHERE retirada_em IS NULL;--> statement-breakpoint
CREATE TABLE `contratos` (
	`id` text PRIMARY KEY NOT NULL,
	`numero` integer NOT NULL,
	`cliente_id` text NOT NULL,
	`modalidade` text NOT NULL,
	`inicio` text NOT NULL,
	`vigencia_ate` text,
	`primeira_competencia` text NOT NULL,
	`dia_vencimento` integer NOT NULL,
	`valor_minimo_centavos` integer,
	`franquia_pb` integer,
	`franquia_cor` integer,
	`preco_pb` integer,
	`preco_cor` integer,
	`ultimo_reajuste` text,
	`encerrado_em` text,
	`observacoes` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`cliente_id`) REFERENCES `clientes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `contratos_numero_unique` ON `contratos` (`numero`);--> statement-breakpoint
CREATE INDEX `contratos_cliente` ON `contratos` (`cliente_id`);--> statement-breakpoint
CREATE TABLE `leituras` (
	`id` text PRIMARY KEY NOT NULL,
	`instalacao_id` text NOT NULL,
	`competencia` text NOT NULL,
	`data` text NOT NULL,
	`contador_pb` integer NOT NULL,
	`contador_cor` integer NOT NULL,
	FOREIGN KEY (`instalacao_id`) REFERENCES `contrato_impressoras`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `leituras_instalacao_competencia` ON `leituras` (`instalacao_id`,`competencia`);