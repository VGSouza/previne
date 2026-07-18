
PRAGMA foreign_keys=OFF;

CREATE TABLE usuarios_v5 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  cpf TEXT UNIQUE,
  matricula TEXT UNIQUE,
  email TEXT UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil_id INTEGER NOT NULL DEFAULT 1 REFERENCES perfis(id),
  unidade_id INTEGER REFERENCES unidades(id),
  area_id INTEGER,
  setor_id INTEGER REFERENCES setores(id),
  cargo_id INTEGER REFERENCES cargos(id),
  turno TEXT DEFAULT 'A',
  ativo INTEGER DEFAULT 1,
  primeiro_acesso INTEGER DEFAULT 1,
  tentativas_login INTEGER DEFAULT 0,
  bloqueado_ate DATETIME,
  ultimo_login DATETIME,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO usuarios_v5 SELECT
  id, nome, cpf, matricula, email, senha_hash, perfil_id, unidade_id,
  area_id, setor_id,
  NULL as cargo_id,
  turno, ativo, primeiro_acesso,
  tentativas_login, bloqueado_ate, ultimo_login, criado_em, atualizado_em
FROM usuarios;

DROP TABLE usuarios;
ALTER TABLE usuarios_v5 RENAME TO usuarios;

PRAGMA foreign_keys=ON;
