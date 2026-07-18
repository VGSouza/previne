
CREATE TABLE IF NOT EXISTS perfis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  descricao TEXT,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO perfis (nome, descricao) VALUES
  ('colaborador', 'Colaborador - abre e acompanha cartões'),
  ('tecnico_ehs', 'Técnico EHS - analisa e trata cartões'),
  ('gestor', 'Gestor - visualiza indicadores da sua área'),
  ('admin', 'Administrador - acesso total ao sistema');

CREATE TABLE IF NOT EXISTS unidades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  codigo TEXT UNIQUE,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO unidades (nome, codigo) VALUES
  ('Previne - Unidade Principal', 'FRMC-01'),
  ('Previne - Filial 2', 'FRMC-02');

CREATE TABLE IF NOT EXISTS areas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unidade_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  codigo TEXT,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (unidade_id) REFERENCES unidades(id)
);

INSERT OR IGNORE INTO areas (unidade_id, nome, codigo) VALUES
  (1, 'Produção', 'PROD'),
  (1, 'Qualidade', 'QUAL'),
  (1, 'Logística', 'LOG'),
  (1, 'Manutenção', 'MNT'),
  (1, 'Almoxarifado', 'ALM'),
  (1, 'Administrativo', 'ADM'),
  (1, 'EHS', 'EHS'),
  (1, 'Engenharia', 'ENG');

CREATE TABLE IF NOT EXISTS setores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  codigo TEXT,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (area_id) REFERENCES areas(id)
);

INSERT OR IGNORE INTO setores (area_id, nome, codigo) VALUES
  (1, 'Linha 1 - Produção', 'L01'),
  (1, 'Linha 2 - Produção', 'L02'),
  (1, 'Linha 3 - Produção', 'L03'),
  (1, 'Sala de Pesagem', 'PESA'),
  (1, 'Sala Limpa', 'SLIM'),
  (3, 'Expedição', 'EXP'),
  (3, 'Recebimento', 'REC'),
  (3, 'Armazém', 'ARM'),
  (4, 'Oficina Mecânica', 'OFIC'),
  (5, 'Almoxarifado Geral', 'ALMG');

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  cpf TEXT UNIQUE,
  matricula TEXT UNIQUE,
  email TEXT UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil_id INTEGER NOT NULL DEFAULT 1,
  unidade_id INTEGER,
  area_id INTEGER,
  setor_id INTEGER,
  turno TEXT DEFAULT 'A',
  ativo INTEGER DEFAULT 1,
  primeiro_acesso INTEGER DEFAULT 1,
  tentativas_login INTEGER DEFAULT 0,
  bloqueado_ate DATETIME,
  ultimo_login DATETIME,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (perfil_id) REFERENCES perfis(id),
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (area_id) REFERENCES areas(id),
  FOREIGN KEY (setor_id) REFERENCES setores(id)
);

INSERT OR IGNORE INTO usuarios (nome, cpf, matricula, email, senha_hash, perfil_id, ativo, primeiro_acesso)
VALUES ('Administrador', '00000000000', 'ADMIN001', 'admin@exemplo.com.br',
        '$2a$10$rOzJqwwz8Y6bVU3sU8hY3eeS8K.oFkYmQhX4VmE0MLpYOX.8FJuuS', 4, 1, 0);

CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  codigo TEXT UNIQUE,
  icone TEXT,
  cor TEXT,
  ordem INTEGER DEFAULT 0,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO categorias (nome, codigo, icone, cor, ordem) VALUES
  ('Comportamento', 'COMP', 'user-shield', '#FDB913', 1),
  ('Condição Insegura / Inadequada', 'COND', 'exclamation-triangle', '#ef4444', 2),
  ('Danos Materiais', 'DANO', 'tools', '#0096D6', 3),
  ('Quase Acidente', 'QUAS', 'bolt', '#FDB913', 4);

CREATE TABLE IF NOT EXISTS subcategorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  descricao TEXT,
  exige_complemento INTEGER DEFAULT 0,
  ordem INTEGER DEFAULT 0,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  criado_por INTEGER,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categoria_id) REFERENCES categorias(id),
  FOREIGN KEY (criado_por) REFERENCES usuarios(id)
);

INSERT OR IGNORE INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (1, 'Não usou EPI ou usou incorretamente', 1, 0),
  (1, 'Não utilizou ou utilização incorreta de LOTO', 2, 0),
  (1, 'Operou máquina/equipamento sem proteção', 3, 0),
  (1, 'Transitou em zona de perigo de máquinas', 4, 0),
  (1, 'Não respeitou área isolada/restrita', 5, 0),
  (1, 'Passou por baixo de máquinas/equipamentos', 6, 0),
  (1, 'Usou ferramentas/máquinas defeituosas', 7, 0),
  (1, 'Descartou resíduos de maneira incorreta', 8, 0),
  (1, 'Neutralizou ou inutilizou sistema de segurança', 9, 0),
  (1, 'Desperdiçou recursos (água/energia/etc)', 10, 0),
  (1, 'Outros (descreva)', 11, 1);

INSERT OR IGNORE INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (2, 'Ausência de proteção ou proteção danificada', 1, 0),
  (2, 'Piso defeituoso ou escorregadio', 2, 0),
  (2, 'Máquina com dispositivo de segurança danificado', 3, 0),
  (2, 'Ferramenta defeituosa', 4, 0),
  (2, 'Material espalhado próximo ao local de trabalho', 5, 0),
  (2, 'Iluminação inadequada', 6, 0),
  (2, 'Escada danificada', 7, 0),
  (2, 'Contentor de resíduos sem identificação/danificado', 8, 0),
  (2, 'Vazamento de utilidades', 9, 0),
  (2, 'Outros (descreva)', 10, 1);

INSERT OR IGNORE INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (3, 'Bateu empilhadeira contra o porta-paletes', 1, 0),
  (3, 'Bateu a transpaleteira contra o rodapé da parede', 2, 0),
  (3, 'Bateu a transpaleteira contra a proteção da pilastra', 3, 0),
  (3, 'Bateu o carrinho manual contra a pilastra', 4, 0),
  (3, 'Vazamento de matéria-prima/produtos', 5, 0),
  (3, 'Bateu caminhão/carreta contra estrutura do armazém', 6, 0),
  (3, 'Princípio de incêndio que tenha gerado perda', 7, 0),
  (3, 'Danificou máquina por operação incorreta', 8, 0),
  (3, 'Danificou piso ao remover máquina/equipamento', 9, 0),
  (3, 'Vazamento de produtos químicos', 10, 0),
  (3, 'Outros (descreva)', 11, 1);

INSERT OR IGNORE INTO subcategorias (categoria_id, nome, ordem, exige_complemento) VALUES
  (4, 'Quase caí da cadeira', 1, 0),
  (4, 'Quase prensei mãos e dedos', 2, 0),
  (4, 'Quase fui atingido por objeto/ferramenta', 3, 0),
  (4, 'Quase me cortei', 4, 0),
  (4, 'Quase fui atropelado', 5, 0),
  (4, 'Quase caí ao subir/descer escada', 6, 0),
  (4, 'Tropecei e quase caí', 7, 0),
  (4, 'Quase me queimei', 8, 0),
  (4, 'Escorreguei, mas não caí', 9, 0),
  (4, 'Outros (descreva)', 10, 1);

CREATE TABLE IF NOT EXISTS cartoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero TEXT UNIQUE NOT NULL,
  tipo_observacao TEXT NOT NULL CHECK(tipo_observacao IN ('risco', 'positiva')),
  area_impactada TEXT NOT NULL CHECK(area_impactada IN ('seguranca_saude', 'meio_ambiente')),
  categoria_id INTEGER,
  subcategoria_id INTEGER,
  subcategoria_complemento TEXT,
  descricao TEXT,
  local_ocorrencia TEXT,
  unidade_id INTEGER,
  area_id INTEGER,
  setor_id INTEGER,
  local_especifico TEXT,
  turno TEXT,
  data_ocorrencia DATE,
  hora_ocorrencia TEXT,
  acoes_imediatas TEXT,
  status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente','em_analise','aprovado','rejeitado','devolvido','em_tratativa','concluido')),
  prioridade TEXT DEFAULT 'media' CHECK(prioridade IN ('baixa','media','alta','critica')),
  observador_id INTEGER NOT NULL,
  analisado_por INTEGER,
  data_analise DATETIME,
  justificativa_analise TEXT,
  acao_imediata_ehs TEXT,
  data_conclusao DATETIME,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categoria_id) REFERENCES categorias(id),
  FOREIGN KEY (subcategoria_id) REFERENCES subcategorias(id),
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (area_id) REFERENCES areas(id),
  FOREIGN KEY (setor_id) REFERENCES setores(id),
  FOREIGN KEY (observador_id) REFERENCES usuarios(id),
  FOREIGN KEY (analisado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS anexos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cartao_id INTEGER NOT NULL,
  nome_arquivo TEXT NOT NULL,
  tipo_mime TEXT,
  tamanho INTEGER,
  dados_base64 TEXT,
  url TEXT,
  descricao TEXT,
  enviado_por INTEGER NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cartao_id) REFERENCES cartoes(id),
  FOREIGN KEY (enviado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS planos_acao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cartao_id INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  problema_identificado TEXT,
  causa_provavel TEXT,
  acao_corretiva TEXT,
  acao_preventiva TEXT,
  evidencia_esperada TEXT,
  criterio_conclusao TEXT,
  prazo DATE,
  prioridade TEXT DEFAULT 'media' CHECK(prioridade IN ('baixa','media','alta','critica')),
  status TEXT DEFAULT 'aberto' CHECK(status IN ('aberto','em_andamento','concluido','cancelado','vencido')),
  data_conclusao DATETIME,
  criado_por INTEGER NOT NULL,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cartao_id) REFERENCES cartoes(id),
  FOREIGN KEY (criado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS empresas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT DEFAULT 'propria' CHECK(tipo IN ('propria','terceira')),
  cnpj TEXT,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO empresas (nome, tipo) VALUES
  ('Previne Medical Care', 'propria');

CREATE TABLE IF NOT EXISTS responsaveis_acao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plano_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  email TEXT,
  setor TEXT,
  empresa_id INTEGER,
  tipo_vinculo TEXT DEFAULT 'propria' CHECK(tipo_vinculo IN ('propria','terceira')),
  usuario_id INTEGER,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plano_id) REFERENCES planos_acao(id),
  FOREIGN KEY (empresa_id) REFERENCES empresas(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS historico (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cartao_id INTEGER NOT NULL,
  usuario_id INTEGER,
  tipo_evento TEXT NOT NULL,
  descricao TEXT NOT NULL,
  dados_anteriores TEXT,
  dados_novos TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cartao_id) REFERENCES cartoes(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS comentarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cartao_id INTEGER NOT NULL,
  usuario_id INTEGER NOT NULL,
  texto TEXT NOT NULL,
  interno INTEGER DEFAULT 0,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cartao_id) REFERENCES cartoes(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS metas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK(tipo IN ('corporativa','unidade','area','colaborador')),
  referencia_id INTEGER,
  periodo_inicio DATE NOT NULL,
  periodo_fim DATE NOT NULL,
  quantidade_meta INTEGER NOT NULL,
  descricao TEXT,
  ativo INTEGER DEFAULT 1,
  criado_por INTEGER,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (criado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,
  acao TEXT NOT NULL,
  tabela TEXT,
  registro_id INTEGER,
  ip_address TEXT,
  user_agent TEXT,
  dados TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS sessoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_agent TEXT,
  expira_em DATETIME NOT NULL,
  ativo INTEGER DEFAULT 1,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE INDEX IF NOT EXISTS idx_cartoes_observador ON cartoes(observador_id);
CREATE INDEX IF NOT EXISTS idx_cartoes_status ON cartoes(status);
CREATE INDEX IF NOT EXISTS idx_cartoes_criado_em ON cartoes(criado_em);
CREATE INDEX IF NOT EXISTS idx_cartoes_categoria ON cartoes(categoria_id);
CREATE INDEX IF NOT EXISTS idx_historico_cartao ON historico(cartao_id);
CREATE INDEX IF NOT EXISTS idx_comentarios_cartao ON comentarios(cartao_id);
CREATE INDEX IF NOT EXISTS idx_planos_cartao ON planos_acao(cartao_id);
CREATE INDEX IF NOT EXISTS idx_sessoes_token ON sessoes(token_hash);
CREATE INDEX IF NOT EXISTS idx_usuarios_cpf ON usuarios(cpf);
CREATE INDEX IF NOT EXISTS idx_usuarios_matricula ON usuarios(matricula);
