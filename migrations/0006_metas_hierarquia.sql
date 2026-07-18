
PRAGMA foreign_keys=OFF;

CREATE TABLE metas_v6 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK(tipo IN ('corporativa','unidade','setor','uf','colaborador')),
  referencia_id INTEGER,
  uf_ref TEXT,
  periodo_inicio DATE NOT NULL,
  periodo_fim DATE NOT NULL,
  quantidade_meta INTEGER NOT NULL,
  descricao TEXT,
  ativo INTEGER DEFAULT 1,
  criado_por INTEGER,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (criado_por) REFERENCES usuarios(id)
);

INSERT INTO metas_v6 (id, tipo, referencia_id, uf_ref, periodo_inicio, periodo_fim,
                       quantidade_meta, descricao, ativo, criado_por, criado_em)
SELECT id,
  CASE tipo WHEN 'area' THEN 'setor' ELSE tipo END,
  referencia_id, NULL,
  periodo_inicio, periodo_fim, quantidade_meta, descricao, ativo, criado_por, criado_em
FROM metas;

DROP TABLE metas;
ALTER TABLE metas_v6 RENAME TO metas;

PRAGMA foreign_keys=ON;
