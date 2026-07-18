import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';

type Bindings = { DB: D1Database };
type Variables = { user: any };

const planos = new Hono<{ Bindings: Bindings; Variables: Variables }>();
planos.use('*', authMiddleware);

planos.get('/', async (c) => {
  const db = c.env.DB;
  const user = c.get('user');
  const { status, cartao_id, page = '1', limit = '20' } = c.req.query();

  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (status) { where += ' AND pa.status = ?'; params.push(status); }
  if (cartao_id) { where += ' AND pa.cartao_id = ?'; params.push(cartao_id); }
  if (user.perfil === 'colaborador') {
    where += ' AND c.observador_id = ?'; params.push(user.id);
  }

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const { results } = await db.prepare(`
    SELECT pa.*, c.numero as cartao_numero, c.tipo_observacao, cat.nome as categoria_nome,
      u.nome as criado_por_nome,
      CASE WHEN pa.prazo < DATE('now') AND pa.status NOT IN ('concluido','cancelado') THEN 1 ELSE 0 END as vencido
    FROM planos_acao pa
    LEFT JOIN cartoes c ON pa.cartao_id = c.id
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    LEFT JOIN usuarios u ON pa.criado_por = u.id
    ${where}
    ORDER BY
      CASE WHEN pa.prazo < DATE('now') AND pa.status NOT IN ('concluido','cancelado') THEN 0 ELSE 1 END,
      pa.prazo ASC
    LIMIT ? OFFSET ?
  `).bind(...params, parseInt(limit), offset).all();

  await db.prepare(`
    UPDATE planos_acao SET status = 'vencido', atualizado_em = CURRENT_TIMESTAMP
    WHERE prazo < DATE('now') AND status IN ('aberto','em_andamento')
  `).run();

  const total = await db.prepare(`SELECT COUNT(*) as cnt FROM planos_acao pa
    LEFT JOIN cartoes c ON pa.cartao_id = c.id ${where}`)
    .bind(...params).first() as any;

  return c.json({ planos: results, total: total?.cnt || 0 });
});

planos.get('/:id', async (c) => {
  const db = c.env.DB;
  const { id } = c.req.param();

  const plano = await db.prepare(`
    SELECT pa.*,
      c.numero as cartao_numero, c.descricao as cartao_descricao,
      c.tipo_observacao, c.data_ocorrencia,
      cat.nome as categoria_nome,
      u.nome as criado_por_nome,
      CASE WHEN pa.prazo < DATE('now') AND pa.status NOT IN ('concluido','cancelado') THEN 1 ELSE 0 END as vencido
    FROM planos_acao pa
    LEFT JOIN cartoes c ON pa.cartao_id = c.id
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    LEFT JOIN usuarios u ON pa.criado_por = u.id
    WHERE pa.id = ?
  `).bind(id).first();

  if (!plano) return c.json({ error: 'Plano não encontrado' }, 404);

  const { results: responsaveis } = await db.prepare(
    `SELECT * FROM responsaveis_acao WHERE plano_id = ? ORDER BY criado_em ASC`
  ).bind(id).all();

  const { results: atualizacoes } = await db.prepare(`
    SELECT ap.*, u.nome as autor_nome
    FROM atualizacoes_plano ap
    LEFT JOIN usuarios u ON ap.usuario_id = u.id
    WHERE ap.plano_id = ?
    ORDER BY ap.criado_em ASC
  `).bind(id).all();

  const { results: evidencias } = await db.prepare(`
    SELECT id, plano_id, usuario_id, descricao, tipo_arquivo, tamanho_kb, criado_em,
      u.nome as autor_nome
    FROM evidencias_acao ea
    LEFT JOIN usuarios u ON ea.usuario_id = u.id
    WHERE ea.plano_id = ?
    ORDER BY ea.criado_em ASC
  `).bind(id).all();

  return c.json({ plano, responsaveis, atualizacoes, evidencias });
});

planos.post('/:id/atualizacao', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  if (!body.texto?.trim()) return c.json({ error: 'Texto obrigatório' }, 400);

  const tipo = body.tipo || 'atualizacao';
  const pct  = body.pct_conclusao != null ? parseInt(body.pct_conclusao) : null;

  await db.prepare(`
    INSERT INTO atualizacoes_plano (plano_id, usuario_id, tipo, texto, pct_conclusao)
    VALUES (?, ?, ?, ?, ?)
  `).bind(id, user.id, tipo, body.texto.trim(), pct).run();

  let novoStatus = body.status || null;
  if (tipo === 'bloqueio') novoStatus = 'aberto';
  if (tipo === 'retomada') novoStatus = 'em_andamento';

  await db.prepare(`
    UPDATE planos_acao SET
      pct_conclusao = COALESCE(?, pct_conclusao),
      status = COALESCE(?, status),
      atualizado_em = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(pct, novoStatus, id).run();

  return c.json({ success: true });
});

planos.post('/:id/evidencia', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  if (!body.dados) return c.json({ error: 'Dados da evidência obrigatórios' }, 400);

  const tamanhoKb = Math.round((body.dados.length * 3) / 4 / 1024);
  if (tamanhoKb > 2048) return c.json({ error: 'Arquivo muito grande. Máximo 2MB.' }, 400);

  const { meta } = await db.prepare(`
    INSERT INTO evidencias_acao (plano_id, usuario_id, descricao, tipo_arquivo, dados, tamanho_kb)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(id, user.id, body.descricao || null, body.tipo_arquivo || 'image/jpeg', body.dados, tamanhoKb).run();

  await db.prepare(`
    INSERT INTO atualizacoes_plano (plano_id, usuario_id, tipo, texto)
    VALUES (?, ?, 'atualizacao', ?)
  `).bind(id, user.id, `Evidência anexada: ${body.descricao || 'Arquivo ' + (meta.last_row_id)}`).run();

  return c.json({ success: true, id: meta.last_row_id });
});

planos.get('/:id/evidencia/:evId', async (c) => {
  const db = c.env.DB;
  const { id, evId } = c.req.param();

  const ev = await db.prepare(
    `SELECT * FROM evidencias_acao WHERE id = ? AND plano_id = ?`
  ).bind(evId, id).first();

  if (!ev) return c.json({ error: 'Evidência não encontrada' }, 404);
  return c.json(ev);
});

planos.patch('/:id/concluir', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  const evCount = await db.prepare(
    `SELECT COUNT(*) as cnt FROM evidencias_acao WHERE plano_id = ?`
  ).bind(id).first() as any;

  if ((evCount?.cnt || 0) === 0) {
    return c.json({ error: 'Inclua ao menos uma evidência antes de concluir.' }, 422);
  }

  await db.prepare(`
    UPDATE planos_acao SET
      status = 'concluido',
      pct_conclusao = 100,
      data_conclusao = CURRENT_TIMESTAMP,
      observacao_conclusao = ?,
      atualizado_em = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(body.observacao || null, id).run();

  await db.prepare(`
    INSERT INTO atualizacoes_plano (plano_id, usuario_id, tipo, texto, pct_conclusao)
    VALUES (?, ?, 'conclusao', ?, 100)
  `).bind(id, user.id, body.observacao || 'Plano concluído com evidências registradas.').run();

  const plano = await db.prepare(`SELECT cartao_id, titulo FROM planos_acao WHERE id = ?`).bind(id).first() as any;
  if (plano) {
    await db.prepare(`INSERT INTO historico (cartao_id, usuario_id, tipo_evento, descricao) VALUES (?, ?, ?, ?)`)
      .bind(plano.cartao_id, user.id, 'plano_concluido', `Plano concluído: ${plano.titulo}`).run();
  }

  return c.json({ success: true });
});

planos.patch('/:id/reabrir', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso não autorizado' }, 403);
  }
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  await db.prepare(`
    UPDATE planos_acao SET status = 'em_andamento', pct_conclusao = 80,
      data_conclusao = NULL, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?
  `).bind(id).run();

  await db.prepare(`
    INSERT INTO atualizacoes_plano (plano_id, usuario_id, tipo, texto)
    VALUES (?, ?, 'reabertura', ?)
  `).bind(id, user.id, body.motivo || 'Plano reaberto para revisão.').run();

  return c.json({ success: true });
});

planos.post('/', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso não autorizado' }, 403);
  }

  const db = c.env.DB;
  const body = await c.req.json();

  if (!body.cartao_id || !body.titulo) {
    return c.json({ error: 'Cartão e título são obrigatórios' }, 400);
  }

  try {
    const result = await db.prepare(`
      INSERT INTO planos_acao (
        cartao_id, titulo, descricao, problema_identificado, causa_provavel,
        acao_corretiva, acao_preventiva, evidencia_esperada, criterio_conclusao,
        prazo, prioridade, status, responsavel_nome, responsavel_email, criado_por
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aberto', ?, ?, ?)
    `).bind(
      body.cartao_id, body.titulo, body.descricao || null,
      body.problema_identificado || null, body.causa_provavel || null,
      body.acao_corretiva || null, body.acao_preventiva || null,
      body.evidencia_esperada || null, body.criterio_conclusao || null,
      body.prazo || null, body.prioridade || 'media',
      body.responsavel_nome || null, body.responsavel_email || null,
      user.id
    ).run();

    const planoId = result.meta.last_row_id;

    if (body.responsaveis?.length > 0) {
      for (const resp of body.responsaveis) {
        await db.prepare(`
          INSERT INTO responsaveis_acao (plano_id, nome, email, setor, empresa_id, tipo_vinculo)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(planoId, resp.nome, resp.email || null, resp.setor || null, resp.empresa_id || null, resp.tipo_vinculo || 'propria').run();
      }
    }

    await db.prepare(`INSERT INTO historico (cartao_id, usuario_id, tipo_evento, descricao) VALUES (?, ?, ?, ?)`)
      .bind(body.cartao_id, user.id, 'plano_criado', `Plano de ação criado: ${body.titulo}`).run();

    return c.json({ success: true, id: planoId }, 201);
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

planos.patch('/:id', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso não autorizado' }, 403);
  }

  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  await db.prepare(`
    UPDATE planos_acao SET
      titulo              = COALESCE(?, titulo),
      descricao           = COALESCE(?, descricao),
      acao_corretiva      = COALESCE(?, acao_corretiva),
      acao_preventiva     = COALESCE(?, acao_preventiva),
      evidencia_esperada  = COALESCE(?, evidencia_esperada),
      criterio_conclusao  = COALESCE(?, criterio_conclusao),
      responsavel_nome    = COALESCE(?, responsavel_nome),
      responsavel_email   = COALESCE(?, responsavel_email),
      prazo               = COALESCE(?, prazo),
      prioridade          = COALESCE(?, prioridade),
      status              = COALESCE(?, status),
      data_conclusao      = CASE WHEN ? = 'concluido' THEN CURRENT_TIMESTAMP ELSE data_conclusao END,
      atualizado_em       = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(
    body.titulo || null, body.descricao || null,
    body.acao_corretiva || null, body.acao_preventiva || null,
    body.evidencia_esperada || null, body.criterio_conclusao || null,
    body.responsavel_nome || null, body.responsavel_email || null,
    body.prazo || null, body.prioridade || null,
    body.status || null, body.status || null, id
  ).run();

  return c.json({ success: true });
});

export default planos;
