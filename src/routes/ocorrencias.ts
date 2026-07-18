import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';

type Bindings = { DB: D1Database };
type Variables = { user: any };

const ocorrencias = new Hono<{ Bindings: Bindings; Variables: Variables }>();
ocorrencias.use('*', authMiddleware);

function generateOcorrenciaNumber(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(Math.random() * 99999).toString().padStart(5, '0');
  return `OC-${year}${month}-${random}`;
}

ocorrencias.get('/', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { status, tipo, unidade_id, periodo_inicio, periodo_fim, page = '1', limit = '20' } = c.req.query();

  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (user.perfil === 'colaborador') {
    where += ' AND o.registrado_por = ?';
    params.push(user.id);
  }
  if (status)        { where += ' AND o.status = ?';                    params.push(status); }
  if (tipo)          { where += ' AND o.tipo = ?';                      params.push(tipo); }
  if (unidade_id)    { where += ' AND o.unidade_id = ?';                params.push(unidade_id); }
  if (periodo_inicio){ where += ' AND DATE(o.data_ocorrencia) >= ?';    params.push(periodo_inicio); }
  if (periodo_fim)   { where += ' AND DATE(o.data_ocorrencia) <= ?';    params.push(periodo_fim); }

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const { results } = await db.prepare(`
    SELECT o.*,
      u.nome  as registrado_por_nome,
      un.nome as unidade_nome, un.uf as estado,
      s.nome  as setor_nome
    FROM ocorrencias o
    LEFT JOIN usuarios u  ON o.registrado_por = u.id
    LEFT JOIN unidades un ON o.unidade_id = un.id
    LEFT JOIN setores  s  ON o.setor_id   = s.id
    ${where}
    ORDER BY o.criado_em DESC
    LIMIT ? OFFSET ?
  `).bind(...params, parseInt(limit), offset).all();

  const total = await db.prepare(`SELECT COUNT(*) as cnt FROM ocorrencias o ${where}`)
    .bind(...params).first() as any;

  return c.json({ ocorrencias: results, total: total?.cnt || 0, page: parseInt(page), limit: parseInt(limit) });
});

ocorrencias.post('/', async (c) => {
  const user = c.get('user');
  const db   = c.env.DB;

  try {
    const body   = await c.req.json();
    const numero = generateOcorrenciaNumber();

    const result = await db.prepare(`
      INSERT INTO ocorrencias (
        numero, tipo, natureza,
        data_ocorrencia, hora_ocorrencia, turno,
        unidade_id, area_id, setor_id, local_especifico,
        envolvido_nome, envolvido_matricula, envolvido_cargo,
        envolvido_empresa, envolvido_vinculo, envolvido_tempo_cargo,
        envolvido_usava_epi, envolvido_epi_adequado,
        parte_corpo_afetada, tipo_lesao,
        afastamento, dias_afastamento, atendimento_medico,
        descricao, sequencia_eventos, condicoes_ambiente,
        causa_imediata, causa_basica, fator_pessoal, fator_trabalho,
        porque_1, porque_2, porque_3, porque_4, porque_5,
        dano_descricao, dano_valor_estimado, equipamento_danificado,
        agente_poluente, quantidade_liberada, area_afetada, acao_contencao,
        acoes_imediatas, area_isolada, equipamento_interditado,
        comunicado_superior, acionado_primeiros_socorros,
        testemunha_1_nome, testemunha_1_matricula,
        testemunha_2_nome, testemunha_2_matricula,
        gravidade, status, registrado_por
      ) VALUES (
        ?,?,?,  ?,?,?,  ?,?,?,?,
        ?,?,?,  ?,?,?,  ?,?,  ?,?,  ?,?,?,
        ?,?,?,  ?,?,?,?,  ?,?,?,?,?,
        ?,?,?,  ?,?,?,?,
        ?,?,?,  ?,?,  ?,?,  ?,?,
        ?,'aberto',?
      )
    `).bind(
      numero, body.tipo, body.natureza,
      body.data_ocorrencia || new Date().toISOString().split('T')[0],
      body.hora_ocorrencia || null, body.turno || null,
      body.unidade_id || null, body.area_id || null, body.setor_id || null, body.local_especifico || null,
      body.envolvido_nome || null, body.envolvido_matricula || null, body.envolvido_cargo || null,
      body.envolvido_empresa || null, body.envolvido_vinculo || null, body.envolvido_tempo_cargo || null,
      body.envolvido_usava_epi ? 1 : 0, body.envolvido_epi_adequado ? 1 : 0,
      body.parte_corpo_afetada || null, body.tipo_lesao || null,
      body.afastamento ? 1 : 0, body.dias_afastamento || 0, body.atendimento_medico ? 1 : 0,
      body.descricao || '', body.sequencia_eventos || null, body.condicoes_ambiente || null,
      body.causa_imediata || null, body.causa_basica || null, body.fator_pessoal || null, body.fator_trabalho || null,
      body.porque_1 || null, body.porque_2 || null, body.porque_3 || null, body.porque_4 || null, body.porque_5 || null,
      body.dano_descricao || null, body.dano_valor_estimado || null, body.equipamento_danificado || null,
      body.agente_poluente || null, body.quantidade_liberada || null, body.area_afetada || null, body.acao_contencao || null,
      body.acoes_imediatas || null,
      body.area_isolada ? 1 : 0, body.equipamento_interditado ? 1 : 0,
      body.comunicado_superior ? 1 : 0, body.acionado_primeiros_socorros ? 1 : 0,
      body.testemunha_1_nome || null, body.testemunha_1_matricula || null,
      body.testemunha_2_nome || null, body.testemunha_2_matricula || null,
      body.gravidade || 'moderada',
      user.id
    ).run();

    const ocorrenciaId = result.meta.last_row_id;

    if (body.anexos && body.anexos.length > 0) {
      for (const anexo of body.anexos) {
        await db.prepare(`
          INSERT INTO ocorrencia_anexos (ocorrencia_id, nome_arquivo, tipo_mime, tamanho, dados_base64, enviado_por)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(ocorrenciaId, anexo.nome, anexo.tipo, anexo.tamanho || 0, anexo.dados, user.id).run();
      }
    }

    await db.prepare(`
      INSERT INTO ocorrencia_historico (ocorrencia_id, usuario_id, tipo_evento, descricao)
      VALUES (?, ?, 'abertura', ?)
    `).bind(ocorrenciaId, user.id, `Relato de ocorrência registrado - Tipo: ${body.tipo}, Natureza: ${body.natureza}`).run();

    return c.json({ success: true, numero, id: ocorrenciaId }, 201);
  } catch (e: any) {
    return c.json({ error: 'Erro ao registrar ocorrência: ' + e.message }, 500);
  }
});

ocorrencias.get('/:id', async (c) => {
  const user = c.get('user');
  const db   = c.env.DB;
  const { id } = c.req.param();

  const oc = await db.prepare(`
    SELECT o.*,
      u.nome  as registrado_por_nome,
      un.nome as unidade_nome, un.uf as estado, s.nome as setor_nome,
      inv.nome as investigado_por_nome
    FROM ocorrencias o
    LEFT JOIN usuarios u  ON o.registrado_por  = u.id
    LEFT JOIN unidades un ON o.unidade_id = un.id
    LEFT JOIN setores  s  ON o.setor_id   = s.id
    LEFT JOIN usuarios inv ON o.investigado_por = inv.id
    WHERE o.id = ?
  `).bind(id).first() as any;

  if (!oc) return c.json({ error: 'Ocorrência não encontrada' }, 404);

  if (user.perfil === 'colaborador' && oc.registrado_por !== user.id) {
    return c.json({ error: 'Acesso negado' }, 403);
  }

  const { results: anexos }   = await db.prepare('SELECT * FROM ocorrencia_anexos WHERE ocorrencia_id = ? ORDER BY criado_em').bind(id).all();
  const { results: historico } = await db.prepare(`
    SELECT h.*, u.nome as usuario_nome FROM ocorrencia_historico h
    LEFT JOIN usuarios u ON h.usuario_id = u.id
    WHERE h.ocorrencia_id = ? ORDER BY h.criado_em DESC
  `).bind(id).all();
  const { results: planos } = await db.prepare('SELECT * FROM ocorrencia_planos WHERE ocorrencia_id = ? ORDER BY criado_em').bind(id).all();

  return c.json({ ...oc, anexos, historico, planos });
});

ocorrencias.patch('/:id', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso não autorizado' }, 403);
  }
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  await db.prepare(`
    UPDATE ocorrencias SET
      status       = COALESCE(?, status),
      gravidade    = COALESCE(?, gravidade),
      observacoes_ehs = COALESCE(?, observacoes_ehs),
      investigado_por = COALESCE(?, investigado_por),
      data_investigacao = CASE WHEN ? = 'em_investigacao' AND data_investigacao IS NULL THEN CURRENT_TIMESTAMP ELSE data_investigacao END,
      data_conclusao    = CASE WHEN ? = 'concluido'      AND data_conclusao IS NULL    THEN CURRENT_TIMESTAMP ELSE data_conclusao END,
      atualizado_em = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(
    body.status || null, body.gravidade || null,
    body.observacoes_ehs || null, body.investigado_por || null,
    body.status || null, body.status || null, id
  ).run();

  await db.prepare(`INSERT INTO ocorrencia_historico (ocorrencia_id, usuario_id, tipo_evento, descricao) VALUES (?, ?, ?, ?)`)
    .bind(id, user.id, 'atualizacao', `Status atualizado para: ${body.status || 'sem mudança'}${body.observacoes_ehs ? ` - ${body.observacoes_ehs}` : ''}`).run();

  return c.json({ success: true });
});

ocorrencias.post('/:id/planos', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso não autorizado' }, 403);
  }
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  if (!body.titulo) return c.json({ error: 'Título obrigatório' }, 400);

  const result = await db.prepare(`
    INSERT INTO ocorrencia_planos (ocorrencia_id, titulo, descricao, acao_corretiva, acao_preventiva,
      responsavel_nome, responsavel_email, prazo, prioridade, criado_por)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, body.titulo, body.descricao || null, body.acao_corretiva || null, body.acao_preventiva || null,
    body.responsavel_nome || null, body.responsavel_email || null, body.prazo || null, body.prioridade || 'media', user.id).run();

  await db.prepare(`INSERT INTO ocorrencia_historico (ocorrencia_id, usuario_id, tipo_evento, descricao) VALUES (?, ?, 'plano_criado', ?)`)
    .bind(id, user.id, `Plano de ação criado: ${body.titulo}`).run();

  return c.json({ success: true, id: result.meta.last_row_id }, 201);
});

ocorrencias.get('/dashboard/stats', async (c) => {
  const user = c.get('user');
  const db   = c.env.DB;

  let whereUser = '';
  const params: any[] = [];
  if (user.perfil === 'colaborador') {
    whereUser = 'WHERE registrado_por = ?';
    params.push(user.id);
  }

  const stats = await db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN tipo = 'acidente'        THEN 1 ELSE 0 END) as acidentes,
      SUM(CASE WHEN tipo = 'quase_acidente'  THEN 1 ELSE 0 END) as quase_acidentes,

      SUM(CASE WHEN natureza LIKE '%pessoal%'    THEN 1 ELSE 0 END) as pessoal,
      SUM(CASE WHEN natureza LIKE '%material%'   THEN 1 ELSE 0 END) as material,
      SUM(CASE WHEN natureza LIKE '%meio_ambiente%' THEN 1 ELSE 0 END) as meio_ambiente,
      SUM(CASE WHEN status = 'aberto'            THEN 1 ELSE 0 END) as abertos,
      SUM(CASE WHEN status = 'em_investigacao'   THEN 1 ELSE 0 END) as em_investigacao,
      SUM(CASE WHEN status = 'concluido'         THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN gravidade = 'grave' OR gravidade = 'critica' THEN 1 ELSE 0 END) as graves,
      SUM(CASE WHEN DATE(criado_em) >= DATE('now', '-30 days')  THEN 1 ELSE 0 END) as mes
    FROM ocorrencias ${whereUser}
  `).bind(...params).first();

  return c.json({ stats });
});

export default ocorrencias;
