import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';

type Bindings = { DB: D1Database };
type Variables = { user: any };

const dados = new Hono<{ Bindings: Bindings; Variables: Variables }>();
dados.use('*', authMiddleware);

dados.get('/unidades', async (c) => {
  const db = c.env.DB;
  const { uf } = c.req.query();
  let query = 'SELECT id, uf, nome FROM unidades';
  const params: any[] = [];
  if (uf) { query += ' WHERE uf = ?'; params.push(uf); }
  query += ' ORDER BY uf, nome';
  const { results } = await db.prepare(query).bind(...params).all();
  return c.json(results);
});

dados.get('/areas', async (c) => {
  const db = c.env.DB;
  const { unidade_id } = c.req.query();
  let query: string;
  const params: any[] = [];
  if (unidade_id) {
    query = `SELECT l.id, l.nome FROM locais l
      JOIN unidade_local ul ON ul.local_id = l.id
      WHERE ul.unidade_id = ? ORDER BY l.nome`;
    params.push(unidade_id);
  } else {
    query = 'SELECT id, nome FROM locais ORDER BY nome';
  }
  const { results } = await db.prepare(query).bind(...params).all();
  return c.json(results);
});

dados.get('/setores', async (c) => {
  const db = c.env.DB;
  const { unidade_id } = c.req.query();
  let query: string;
  const params: any[] = [];
  if (unidade_id) {
    query = `SELECT DISTINCT s.id, s.nome FROM setores s
      JOIN unidade_setor_cargo usc ON usc.setor_id = s.id
      WHERE usc.unidade_id = ? ORDER BY s.nome`;
    params.push(unidade_id);
  } else {
    query = 'SELECT id, nome FROM setores ORDER BY nome';
  }
  const { results } = await db.prepare(query).bind(...params).all();
  return c.json(results);
});

dados.get('/categorias', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare('SELECT * FROM categorias WHERE ativo = 1 ORDER BY ordem').all();
  return c.json(results);
});

dados.get('/subcategorias', async (c) => {
  const db = c.env.DB;
  const { categoria_id, incluir_inativos } = c.req.query();
  const user = c.get('user') as any;
  const verTodas = incluir_inativos === '1' && user && user.perfil === 'admin';
  let query = verTodas ? 'SELECT * FROM subcategorias WHERE 1=1' : 'SELECT * FROM subcategorias WHERE ativo = 1';
  const params: any[] = [];
  if (categoria_id) { query += ' AND categoria_id = ?'; params.push(categoria_id); }
  query += ' ORDER BY ordem';
  const { results } = await db.prepare(query).bind(...params).all();
  return c.json(results);
});

dados.get('/empresas', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare('SELECT * FROM empresas WHERE ativo = 1 ORDER BY nome').all();
  return c.json(results);
});

dados.get('/usuarios', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso negado' }, 403);
  }
  const db = c.env.DB;
  const { perfil, unidade_id: uid_filter, ativo = '1' } = c.req.query();
  let where = 'WHERE u.ativo = ?';
  const params: any[] = [ativo];
  if (perfil) { where += ' AND p.nome = ?'; params.push(perfil); }
  if (uid_filter) { where += ' AND u.unidade_id = ?'; params.push(uid_filter); }
  const { results } = await db.prepare(`
    SELECT u.id, u.nome, u.cpf, u.matricula, u.email, u.turno, u.ativo, u.ultimo_login,
      u.unidade_id, u.setor_id, u.cargo_id,
      p.nome as perfil, un.nome as unidade_nome, un.uf,
      s.nome as setor_nome, cg.nome as cargo_nome
    FROM usuarios u
    LEFT JOIN perfis p ON u.perfil_id = p.id
    LEFT JOIN unidades un ON u.unidade_id = un.id
    LEFT JOIN setores s ON u.setor_id = s.id
    LEFT JOIN cargos cg ON u.cargo_id = cg.id
    ${where} ORDER BY u.nome
  `).bind(...params).all();
  return c.json(results);
});

dados.get('/metas', async (c) => {
  const db = c.env.DB;
  const { tipo, periodo } = c.req.query();
  let where = 'WHERE m.ativo = 1';
  const params: any[] = [];
  if (tipo) { where += ' AND m.tipo = ?'; params.push(tipo); }
  if (periodo) { where += ' AND m.periodo_inicio <= ? AND m.periodo_fim >= ?'; params.push(periodo, periodo); }
  const { results } = await db.prepare(`
    SELECT m.*,
      u.nome as criado_por_nome,
      CASE
        WHEN m.tipo = 'unidade' THEN un.nome
        WHEN m.tipo = 'setor'   THEN s.nome
        WHEN m.tipo = 'uf'      THEN m.uf_ref
        ELSE 'Corporativa'
      END as referencia_nome
    FROM metas m
    LEFT JOIN usuarios u  ON m.criado_por = u.id
    LEFT JOIN unidades un ON m.tipo = 'unidade' AND m.referencia_id = un.id
    LEFT JOIN setores s   ON m.tipo = 'setor'   AND m.referencia_id = s.id
    ${where} ORDER BY m.tipo, m.periodo_inicio DESC
  `).bind(...params).all();
  return c.json(results);
});

dados.post('/metas', async (c) => {
  const user = c.get('user');
  if (!['admin', 'tecnico_ehs'].includes(user.perfil)) return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();
  const result = await db.prepare(`
    INSERT INTO metas (tipo, referencia_id, uf_ref, periodo_inicio, periodo_fim, quantidade_meta, descricao, criado_por)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    body.tipo,
    body.referencia_id || null,
    body.uf_ref || null,
    body.periodo_inicio,
    body.periodo_fim,
    body.quantidade_meta,
    body.descricao || null,
    user.id
  ).run();
  return c.json({ success: true, id: result.meta.last_row_id }, 201);
});

dados.post('/subcategorias', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();
  const result = await db.prepare(`
    INSERT INTO subcategorias (categoria_id, nome, descricao, exige_complemento, ordem, criado_por)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(body.categoria_id, body.nome, body.descricao || null, body.exige_complemento ? 1 : 0, body.ordem || 99, user.id).run();
  return c.json({ success: true, id: result.meta.last_row_id }, 201);
});

dados.patch('/subcategorias/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();
  await db.prepare(`
    UPDATE subcategorias SET nome = COALESCE(?, nome), ativo = COALESCE(?, ativo),
    exige_complemento = COALESCE(?, exige_complemento) WHERE id = ?
  `).bind(body.nome || null, body.ativo !== undefined ? (body.ativo ? 1 : 0) : null, body.exige_complemento !== undefined ? (body.exige_complemento ? 1 : 0) : null, id).run();
  return c.json({ success: true });
});

dados.post('/usuarios', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();

  const senhaHash = 'primeiro_acesso';

  try {
    const result = await db.prepare(`
      INSERT INTO usuarios (nome, cpf, matricula, email, senha_hash, perfil_id, unidade_id, setor_id, cargo_id, turno, primeiro_acesso)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).bind(
      body.nome, body.cpf?.replace(/[.\-]/g, '') || null, body.matricula || null,
      body.email || null, senhaHash, body.perfil_id || 1,
      body.unidade_id || null, body.setor_id || null, body.cargo_id || null, body.turno || 'A'
    ).run();
    return c.json({ success: true, id: result.meta.last_row_id }, 201);
  } catch (e: any) {
    return c.json({ error: 'Erro ao criar usuário: ' + e.message }, 500);
  }
});

dados.patch('/usuarios/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();

  const sets: string[] = ['atualizado_em = CURRENT_TIMESTAMP'];
  const params: any[] = [];

  if (body.nome !== undefined)      { sets.push('nome = ?');       params.push(body.nome || null); }
  if (body.perfil_id !== undefined) { sets.push('perfil_id = ?');  params.push(body.perfil_id || null); }
  if (body.unidade_id !== undefined){ sets.push('unidade_id = ?'); params.push(body.unidade_id || null); }
  if (body.setor_id !== undefined)  { sets.push('setor_id = ?');   params.push(body.setor_id || null); }
  if (body.cargo_id !== undefined)  { sets.push('cargo_id = ?');   params.push(body.cargo_id || null); }
  if (body.turno !== undefined)     { sets.push('turno = ?');      params.push(body.turno || null); }
  if (body.ativo !== undefined)     { sets.push('ativo = ?');      params.push(body.ativo ? 1 : 0); }

  params.push(id);
  await db.prepare(`UPDATE usuarios SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();
  return c.json({ success: true });
});

dados.get('/exportar', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin', 'gestor'].includes(user.perfil)) return c.json({ error: 'Acesso negado' }, 403);

  const db = c.env.DB;
  const { periodo_inicio, periodo_fim, setor_id: exp_setor, unidade_id, status, categoria_id } = c.req.query();

  let where = 'WHERE 1=1';
  const params: any[] = [];
  if (periodo_inicio) { where += ' AND DATE(c.criado_em) >= ?'; params.push(periodo_inicio); }
  if (periodo_fim) { where += ' AND DATE(c.criado_em) <= ?'; params.push(periodo_fim); }
  if (exp_setor) { where += ' AND c.setor_id = ?'; params.push(exp_setor); }
  if (unidade_id) { where += ' AND c.unidade_id = ?'; params.push(unidade_id); }
  if (status) { where += ' AND c.status = ?'; params.push(status); }
  if (categoria_id) { where += ' AND c.categoria_id = ?'; params.push(categoria_id); }

  const { results: cartoes } = await db.prepare(`
    SELECT c.numero, c.tipo_observacao, c.area_impactada, c.status, c.prioridade,
      c.descricao, c.local_ocorrencia, c.turno, c.data_ocorrencia, c.hora_ocorrencia,
      c.acoes_imediatas, c.justificativa_analise, c.acao_imediata_ehs,
      c.criado_em, c.data_analise, c.data_conclusao,
      u.nome as observador_nome, u.matricula as observador_matricula,
      cat.nome as categoria, sub.nome as subcategoria,
      un.nome as unidade, un.uf as estado, s.nome as setor, lc.nome as local_fisico,
      cg.nome as cargo, c.local_especifico, an.nome as analisado_por
    FROM cartoes c
    LEFT JOIN usuarios u ON c.observador_id = u.id
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    LEFT JOIN subcategorias sub ON c.subcategoria_id = sub.id
    LEFT JOIN unidades un ON c.unidade_id = un.id
    LEFT JOIN setores s ON c.setor_id = s.id
    LEFT JOIN cargos cg ON c.cargo_id = cg.id
    LEFT JOIN locais lc ON c.local_id = lc.id
    LEFT JOIN usuarios an ON c.analisado_por = an.id
    ${where} ORDER BY c.criado_em DESC LIMIT 5000
  `).bind(...params).all();

  const { results: planos } = await db.prepare(`
    SELECT pa.*, c.numero as cartao_numero,
      u.nome as criado_por_nome,
      CASE WHEN pa.prazo < DATE('now') AND pa.status NOT IN ('concluido','cancelado') THEN 'SIM' ELSE 'NÃO' END as vencido
    FROM planos_acao pa
    LEFT JOIN cartoes c ON pa.cartao_id = c.id
    LEFT JOIN usuarios u ON pa.criado_por = u.id
    ORDER BY pa.criado_em DESC LIMIT 5000
  `).all();

  const { results: responsaveis } = await db.prepare(`
    SELECT ra.*, pa.titulo as plano_titulo, c.numero as cartao_numero,
      e.nome as empresa_nome
    FROM responsaveis_acao ra
    LEFT JOIN planos_acao pa ON ra.plano_id = pa.id
    LEFT JOIN cartoes c ON pa.cartao_id = c.id
    LEFT JOIN empresas e ON ra.empresa_id = e.id
    LIMIT 5000
  `).all();

  return c.json({ cartoes, planos, responsaveis });
});

dados.get('/ufs', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare(
    `SELECT uf, COUNT(*) as total_unidades FROM unidades GROUP BY uf ORDER BY uf`
  ).all();
  return c.json(results);
});

dados.post('/ufs', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { uf } = await c.req.json();
  if (!uf || uf.length !== 2) return c.json({ error: 'UF deve ter 2 letras' }, 400);
  return c.json({ success: true, uf: uf.toUpperCase() });
});

dados.post('/unidades', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();
  if (!body.nome || !body.uf) return c.json({ error: 'Nome e UF são obrigatórios' }, 400);
  try {
    const result = await db.prepare(
      `INSERT INTO unidades (nome, uf) VALUES (?, ?)`
    ).bind(body.nome.trim(), body.uf.toUpperCase().trim()).run();
    return c.json({ success: true, id: result.meta.last_row_id }, 201);
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Unidade já existe nesta UF' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.patch('/unidades/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();
  try {
    await db.prepare(
      `UPDATE unidades SET nome = COALESCE(?, nome), uf = COALESCE(?, uf) WHERE id = ?`
    ).bind(body.nome?.trim() || null, body.uf?.toUpperCase().trim() || null, id).run();
    return c.json({ success: true });
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Unidade já existe nesta UF' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.delete('/unidades/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const { results: emUso } = await db.prepare(
    `SELECT COUNT(*) as n FROM cartoes WHERE unidade_id = ?`
  ).bind(id).all();
  if ((emUso[0] as any).n > 0) return c.json({ error: 'Unidade possui cartões vinculados e não pode ser removida' }, 409);
  await db.prepare(`DELETE FROM unidade_setor_cargo WHERE unidade_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM unidade_local WHERE unidade_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM unidades WHERE id = ?`).bind(id).run();
  return c.json({ success: true });
});

dados.post('/setores', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();
  if (!body.nome) return c.json({ error: 'Nome é obrigatório' }, 400);
  try {
    const result = await db.prepare(
      `INSERT INTO setores (nome) VALUES (?)`
    ).bind(body.nome.trim()).run();
    return c.json({ success: true, id: result.meta.last_row_id }, 201);
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Setor já existe' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.patch('/setores/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();
  try {
    await db.prepare(`UPDATE setores SET nome = ? WHERE id = ?`).bind(body.nome.trim(), id).run();
    return c.json({ success: true });
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Setor já existe' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.delete('/setores/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const { results: emUso } = await db.prepare(
    `SELECT COUNT(*) as n FROM cartoes WHERE setor_id = ?`
  ).bind(id).all();
  if ((emUso[0] as any).n > 0) return c.json({ error: 'Setor possui cartões vinculados e não pode ser removido' }, 409);
  await db.prepare(`DELETE FROM unidade_setor_cargo WHERE setor_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM setores WHERE id = ?`).bind(id).run();
  return c.json({ success: true });
});

dados.get('/locais', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare(`SELECT id, nome FROM locais ORDER BY nome`).all();
  return c.json(results);
});

dados.post('/locais', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();
  if (!body.nome) return c.json({ error: 'Nome é obrigatório' }, 400);
  try {
    const result = await db.prepare(
      `INSERT INTO locais (nome) VALUES (?)`
    ).bind(body.nome.trim()).run();
    return c.json({ success: true, id: result.meta.last_row_id }, 201);
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Local já existe' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.patch('/locais/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();
  try {
    await db.prepare(`UPDATE locais SET nome = ? WHERE id = ?`).bind(body.nome.trim(), id).run();
    return c.json({ success: true });
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Local já existe' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.delete('/locais/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const { results: emUso } = await db.prepare(
    `SELECT COUNT(*) as n FROM cartoes WHERE local_id = ?`
  ).bind(id).all();
  if ((emUso[0] as any).n > 0) return c.json({ error: 'Local possui cartões vinculados e não pode ser removido' }, 409);
  await db.prepare(`DELETE FROM unidade_local WHERE local_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM locais WHERE id = ?`).bind(id).run();
  return c.json({ success: true });
});

dados.get('/cargos', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare(`SELECT id, nome FROM cargos ORDER BY nome`).all();
  return c.json(results);
});

dados.post('/cargos', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const body = await c.req.json();
  if (!body.nome) return c.json({ error: 'Nome é obrigatório' }, 400);
  try {
    const result = await db.prepare(`INSERT INTO cargos (nome) VALUES (?)`).bind(body.nome.trim()).run();
    return c.json({ success: true, id: result.meta.last_row_id }, 201);
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Cargo já existe' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.patch('/cargos/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const body = await c.req.json();
  try {
    await db.prepare(`UPDATE cargos SET nome = ? WHERE id = ?`).bind(body.nome.trim(), id).run();
    return c.json({ success: true });
  } catch (e: any) {
    if (e.message?.includes('UNIQUE')) return c.json({ error: 'Cargo já existe' }, 409);
    return c.json({ error: e.message }, 500);
  }
});

dados.delete('/cargos/:id', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { id } = c.req.param();
  const { results: emUso } = await db.prepare(
    `SELECT COUNT(*) as n FROM cartoes WHERE cargo_id = ?`
  ).bind(id).all();
  if ((emUso[0] as any).n > 0) return c.json({ error: 'Cargo possui cartões vinculados e não pode ser removido' }, 409);
  await db.prepare(`DELETE FROM unidade_setor_cargo WHERE cargo_id = ?`).bind(id).run();
  await db.prepare(`DELETE FROM cargos WHERE id = ?`).bind(id).run();
  return c.json({ success: true });
});

dados.get('/auditoria', async (c) => {
  const user = c.get('user');
  if (user.perfil !== 'admin') return c.json({ error: 'Acesso negado' }, 403);
  const db = c.env.DB;
  const { results } = await db.prepare(`
    SELECT au.*, u.nome as usuario_nome FROM auditoria au
    LEFT JOIN usuarios u ON au.usuario_id = u.id
    ORDER BY au.criado_em DESC LIMIT 500
  `).all();
  return c.json(results);
});

export default dados;
