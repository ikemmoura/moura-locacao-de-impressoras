-- Os perfis passam a ser dois: administrador e funcionário.
UPDATE usuarios SET papel = 'funcionario' WHERE papel <> 'admin';
