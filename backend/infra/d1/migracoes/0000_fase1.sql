CREATE TABLE `cliente_contatos` (
	`id` text PRIMARY KEY NOT NULL,
	`cliente_id` text NOT NULL,
	`nome` text NOT NULL,
	`cargo` text,
	`telefone` text,
	`email` text,
	FOREIGN KEY (`cliente_id`) REFERENCES `clientes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `cliente_contatos_cliente` ON `cliente_contatos` (`cliente_id`);--> statement-breakpoint
CREATE TABLE `cliente_enderecos` (
	`id` text PRIMARY KEY NOT NULL,
	`cliente_id` text NOT NULL,
	`descricao` text NOT NULL,
	`cep` text,
	`logradouro` text NOT NULL,
	`numero` text,
	`complemento` text,
	`bairro` text,
	`cidade` text,
	`uf` text,
	FOREIGN KEY (`cliente_id`) REFERENCES `clientes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `cliente_enderecos_cliente` ON `cliente_enderecos` (`cliente_id`);--> statement-breakpoint
CREATE TABLE `clientes` (
	`id` text PRIMARY KEY NOT NULL,
	`tipo` text NOT NULL,
	`nome` text NOT NULL,
	`nome_fantasia` text,
	`documento` text,
	`inscricao_estadual` text,
	`email` text,
	`telefone` text,
	`observacoes` text,
	`ativo` integer DEFAULT true NOT NULL,
	`busca` text NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`atualizado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `clientes_documento_unique` ON `clientes` (`documento`);--> statement-breakpoint
CREATE INDEX `clientes_nome` ON `clientes` (`nome`);--> statement-breakpoint
CREATE TABLE `impressoras` (
	`id` text PRIMARY KEY NOT NULL,
	`numero_serie` text NOT NULL,
	`patrimonio` text,
	`marca` text NOT NULL,
	`modelo` text NOT NULL,
	`colorida` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'disponivel' NOT NULL,
	`contador_pb` integer DEFAULT 0 NOT NULL,
	`contador_cor` integer DEFAULT 0 NOT NULL,
	`data_compra` text,
	`valor_compra_centavos` integer,
	`observacoes` text,
	`busca` text NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`atualizado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `impressoras_numero_serie_unique` ON `impressoras` (`numero_serie`);--> statement-breakpoint
CREATE INDEX `impressoras_status` ON `impressoras` (`status`);--> statement-breakpoint
CREATE TABLE `log_auditoria` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` text NOT NULL,
	`acao` text NOT NULL,
	`entidade` text NOT NULL,
	`entidade_id` text,
	`dados` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `log_auditoria_entidade` ON `log_auditoria` (`entidade`,`entidade_id`);--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`nome` text NOT NULL,
	`papel` text NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_email_unique` ON `usuarios` (`email`);