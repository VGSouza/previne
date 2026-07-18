CREATE TABLE IF NOT EXISTS atualizacoes_plano (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plano_id INTEGER NOT NULL,
  usuario_id INTEGER NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'atualizacao'
    CHECK(tipo IN ('atualizacao','bloqueio','retomada','conclusao','reabertura','comentario')),
  texto TEXT NOT NULL,
  pct_conclusao INTEGER DEFAULT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plano_id) REFERENCES planos_acao(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS evidencias_acao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plano_id INTEGER NOT NULL,
  usuario_id INTEGER NOT NULL,
  descricao TEXT,
  tipo_arquivo TEXT,
  dados TEXT NOT NULL,
  tamanho_kb INTEGER,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plano_id) REFERENCES planos_acao(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

ALTER TABLE planos_acao ADD COLUMN pct_conclusao INTEGER DEFAULT 0;
ALTER TABLE planos_acao ADD COLUMN responsavel_nome TEXT;
ALTER TABLE planos_acao ADD COLUMN responsavel_email TEXT;
ALTER TABLE planos_acao ADD COLUMN observacao_conclusao TEXT;
