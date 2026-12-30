CREATE TABLE `contas` (
	`id` text PRIMARY KEY NOT NULL,
	`despesa_fixa_id` text,
	`competencia` text,
	`descricao` text NOT NULL,
	`categoria` text NOT NULL,
	`fornecedor` text,
	`valor_centavos` integer NOT NULL,
	`vencimento` text NOT NULL,
	`observacoes` text,
	`ajustada` integer NOT NULL,
	`status` text NOT NULL,
	`pago_em` text,
	`valor_pago_centavos` integer,
	`forma_pagamento` text,
	`motivo_cancelamento` text,
	`busca` text NOT NULL,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`despesa_fixa_id`) REFERENCES `despesas_fixas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `contas_vencimento` ON `contas` (`status`,`vencimento`);--> statement-breakpoint
CREATE UNIQUE INDEX `contas_despesa_competencia` ON `contas` (`despesa_fixa_id`,`competencia`);--> statement-breakpoint
CREATE TABLE `despesas_fixas` (
	`id` text PRIMARY KEY NOT NULL,
	`descricao` text NOT NULL,
	`categoria` text NOT NULL,
	`fornecedor` text,
	`valor_centavos` integer NOT NULL,
	`valor_varia` integer NOT NULL,
	`dia_vencimento` integer NOT NULL,
	`inicio` text NOT NULL,
	`fim` text,
	`ativa` integer NOT NULL,
	`observacoes` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_log_auditoria` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` text,
	`acao` text NOT NULL,
	`entidade` text NOT NULL,
	`entidade_id` text,
	`dados` text,
	`criado_em` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_log_auditoria`("id", "usuario_id", "acao", "entidade", "entidade_id", "dados", "criado_em") SELECT "id", "usuario_id", "acao", "entidade", "entidade_id", "dados", "criado_em" FROM `log_auditoria`;--> statement-breakpoint
DROP TABLE `log_auditoria`;--> statement-breakpoint
ALTER TABLE `__new_log_auditoria` RENAME TO `log_auditoria`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `log_auditoria_entidade` ON `log_auditoria` (`entidade`,`entidade_id`);