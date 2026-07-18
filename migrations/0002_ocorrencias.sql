
CREATE TABLE IF NOT EXISTS ocorrencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero TEXT UNIQUE NOT NULL,

  tipo TEXT NOT NULL CHECK(tipo IN ('acidente','quase_acidente')),

  natureza TEXT NOT NULL CHECK(natureza IN ('pessoal','material','meio_ambiente','pessoal_material','pessoal_meio_ambiente','material_meio_ambiente','multipla')),

  data_ocorrencia DATE NOT NULL,
  hora_ocorrencia TEXT,
  turno TEXT CHECK(turno IN ('A','B','C','ADM')),
  unidade_id INTEGER,
  area_id INTEGER,
  setor_id INTEGER,
  local_especifico TEXT,

  envolvido_nome TEXT,
  envolvido_matricula TEXT,
  envolvido_cargo TEXT,
  envolvido_empresa TEXT,
  envolvido_vinculo TEXT CHECK(envolvido_vinculo IN ('propria','terceirizada','visitante','estagiario')),
  envolvido_tempo_cargo TEXT,
  envolvido_usava_epi INTEGER DEFAULT 0,
  envolvido_epi_adequado INTEGER DEFAULT 0,
  parte_corpo_afetada TEXT,
  tipo_lesao TEXT,
  afastamento INTEGER DEFAULT 0,
  dias_afastamento INTEGER DEFAULT 0,
  atendimento_medico INTEGER DEFAULT 0,

  descricao TEXT NOT NULL,
  sequencia_eventos TEXT,
  condicoes_ambiente TEXT,

  causa_imediata TEXT,
  causa_basica TEXT,
  fator_pessoal TEXT,
  fator_trabalho TEXT,
  porque_1 TEXT,
  porque_2 TEXT,
  porque_3 TEXT,
  porque_4 TEXT,
  porque_5 TEXT,

  dano_descricao TEXT,
  dano_valor_estimado REAL,
  equipamento_danificado TEXT,

  agente_poluente TEXT,
  quantidade_liberada TEXT,
  area_afetada TEXT,
  acao_contencao TEXT,

  acoes_imediatas TEXT,
  area_isolada INTEGER DEFAULT 0,
  equipamento_interditado INTEGER DEFAULT 0,
  comunicado_superior INTEGER DEFAULT 0,
  acionado_primeiros_socorros INTEGER DEFAULT 0,

  testemunha_1_nome TEXT,
  testemunha_1_matricula TEXT,
  testemunha_2_nome TEXT,
  testemunha_2_matricula TEXT,

  status TEXT DEFAULT 'aberto' CHECK(status IN ('aberto','em_investigacao','concluido','arquivado')),
  gravidade TEXT DEFAULT 'moderada' CHECK(gravidade IN ('leve','moderada','grave','critica')),
  registrado_por INTEGER NOT NULL,
  investigado_por INTEGER,
  data_investigacao DATETIME,
  data_conclusao DATETIME,
  observacoes_ehs TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (area_id) REFERENCES areas(id),
  FOREIGN KEY (setor_id) REFERENCES setores(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id),
  FOREIGN KEY (investigado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS ocorrencia_anexos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ocorrencia_id INTEGER NOT NULL,
  nome_arquivo TEXT NOT NULL,
  tipo_mime TEXT,
  tamanho INTEGER,
  dados_base64 TEXT,
  descricao TEXT,
  enviado_por INTEGER NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ocorrencia_id) REFERENCES ocorrencias(id),
  FOREIGN KEY (enviado_por) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS ocorrencia_historico (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ocorrencia_id INTEGER NOT NULL,
  usuario_id INTEGER,
  tipo_evento TEXT NOT NULL,
  descricao TEXT NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ocorrencia_id) REFERENCES ocorrencias(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS ocorrencia_planos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ocorrencia_id INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  acao_corretiva TEXT,
  acao_preventiva TEXT,
  responsavel_nome TEXT,
  responsavel_email TEXT,
  prazo DATE,
  prioridade TEXT DEFAULT 'media' CHECK(prioridade IN ('baixa','media','alta','critica')),
  status TEXT DEFAULT 'aberto' CHECK(status IN ('aberto','em_andamento','concluido','cancelado')),
  criado_por INTEGER NOT NULL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ocorrencia_id) REFERENCES ocorrencias(id),
  FOREIGN KEY (criado_por) REFERENCES usuarios(id)
);

CREATE INDEX IF NOT EXISTS idx_ocorrencias_status ON ocorrencias(status);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_tipo ON ocorrencias(tipo);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_registrado_por ON ocorrencias(registrado_por);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_data ON ocorrencias(data_ocorrencia);
CREATE INDEX IF NOT EXISTS idx_ocorrencia_historico ON ocorrencia_historico(ocorrencia_id);
CREATE INDEX IF NOT EXISTS idx_ocorrencia_planos ON ocorrencia_planos(ocorrencia_id);
