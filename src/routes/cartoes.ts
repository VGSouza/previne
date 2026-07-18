import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import { generateCartaoNumber } from '../utils/auth';

type Bindings = { DB: D1Database };
type Variables = { user: any };

const cartoes = new Hono<{ Bindings: Bindings; Variables: Variables }>();
cartoes.use('*', authMiddleware);

cartoes.get('/', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { status, categoria_id, unidade_id, setor_id, local_id, periodo_inicio, periodo_fim, page = '1', limit = '20' } = c.req.query();

  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (user.perfil === 'colaborador') {
    where += ' AND c.observador_id = ?';
    params.push(user.id);
  }

  if (status) { where += ' AND c.status = ?'; params.push(status); }
  if (categoria_id) { where += ' AND c.categoria_id = ?'; params.push(categoria_id); }
  if (unidade_id) { where += ' AND c.unidade_id = ?'; params.push(unidade_id); }
  if (setor_id) { where += ' AND c.setor_id = ?'; params.push(setor_id); }
  if (local_id) { where += ' AND c.local_id = ?'; params.push(local_id); }
  if (periodo_inicio) { where += ' AND DATE(c.criado_em) >= ?'; params.push(periodo_inicio); }
  if (periodo_fim) { where += ' AND DATE(c.criado_em) <= ?'; params.push(periodo_fim); }

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const { results } = await db.prepare(`
    SELECT c.*,
      u.nome as observador_nome, u.matricula as observador_matricula,
      cat.nome as categoria_nome, cat.icone as categoria_icone, cat.cor as categoria_cor,
      sub.nome as subcategoria_nome,
      un.nome as unidade_nome, un.uf as uf_nome, s.nome as setor_nome, cg.nome as cargo_nome, lc.nome as local_nome,
      an.nome as analisado_por_nome,
      (SELECT COUNT(*) FROM anexos ax WHERE ax.cartao_id = c.id) as total_anexos,
      (SELECT COUNT(*) FROM planos_acao pa WHERE pa.cartao_id = c.id) as total_planos
    FROM cartoes c
    LEFT JOIN usuarios u ON c.observador_id = u.id
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    LEFT JOIN subcategorias sub ON c.subcategoria_id = sub.id
    LEFT JOIN unidades un ON c.unidade_id = un.id
    LEFT JOIN setores s ON c.setor_id = s.id
    LEFT JOIN cargos cg ON c.cargo_id = cg.id
    LEFT JOIN locais lc ON c.local_id = lc.id
    LEFT JOIN usuarios an ON c.analisado_por = an.id
    ${where}
    ORDER BY c.criado_em DESC
    LIMIT ? OFFSET ?
  `).bind(...params, parseInt(limit), offset).all();

  const total = await db.prepare(`SELECT COUNT(*) as cnt FROM cartoes c ${where}`)
    .bind(...params).first() as any;

  return c.json({
    cartoes: results,
    total: total?.cnt || 0,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

cartoes.post('/', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;

  try {
    const body = await c.req.json();
    const numero = generateCartaoNumber();

    const gravidadeValida = ['leve', 'grave', 'fatal'];
    const gravidade_acidente = (body.categoria_id === 5 && gravidadeValida.includes(body.gravidade_acidente))
      ? body.gravidade_acidente : null;

    const AREA_BY_CATEGORIA: Record<number, string> = {
      1: 'seguranca_saude',
      2: 'seguranca_saude',
      3: 'meio_ambiente',
      4: 'seguranca_saude',
      5: 'seguranca_saude',
    };
    const categoriaId = Number(body.categoria_id);
    const area_impactada = AREA_BY_CATEGORIA[categoriaId] ?? (body.area_impactada || 'seguranca_saude');

    const result = await db.prepare(`
      INSERT INTO cartoes (
        numero, tipo_observacao, area_impactada, categoria_id, subcategoria_id,
        subcategoria_complemento, descricao, local_ocorrencia, unidade_id,
        setor_id, cargo_id, local_id, local_especifico, uf,
        turno, data_ocorrencia, hora_ocorrencia,
        acoes_imediatas, gravidade_acidente, status, observador_id, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(
      numero,
      body.tipo_observacao,
      area_impactada,
      body.categoria_id || null,
      body.subcategoria_id || null,
      body.subcategoria_complemento || null,
      body.descricao || null,
      body.local_ocorrencia || null,
      body.unidade_id || null,
      body.setor_id || null,
      body.cargo_id || null,
      body.local_id || null,
      body.local_especifico || null,
      body.uf || null,
      body.turno || null,
      body.data_ocorrencia || new Date().toISOString().split('T')[0],
      body.hora_ocorrencia || null,
      body.acoes_imediatas || null,
      gravidade_acidente,
      user.id
    ).run();

    const cartaoId = result.meta.last_row_id;

    if (body.anexos && body.anexos.length > 0) {
      for (const anexo of body.anexos) {
        await db.prepare(`
          INSERT INTO anexos (cartao_id, nome_arquivo, tipo_mime, tamanho, dados_base64, enviado_por)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(cartaoId, anexo.nome, anexo.tipo, anexo.tamanho || 0, anexo.dados, user.id).run();
      }
    }

    await db.prepare(`
      INSERT INTO historico (cartao_id, usuario_id, tipo_evento, descricao)
      VALUES (?, ?, 'criacao', 'Cartão de Observação aberto pelo colaborador')
    `).bind(cartaoId, user.id).run();

    return c.json({ success: true, numero, id: cartaoId }, 201);
  } catch (e: any) {
    return c.json({ error: 'Erro ao criar cartão: ' + e.message }, 500);
  }
});

cartoes.get('/:id', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { id } = c.req.param();

  const cartao = await db.prepare(`
    SELECT c.*,
      u.nome as observador_nome, u.matricula as observador_matricula, u.email as observador_email,
      cat.nome as categoria_nome, cat.icone as categoria_icone, cat.cor as categoria_cor,
      sub.nome as subcategoria_nome, sub.exige_complemento,
      un.nome as unidade_nome, un.uf as uf_nome, s.nome as setor_nome, cg.nome as cargo_nome, lc.nome as local_nome,
      an.nome as analisado_por_nome
    FROM cartoes c
    LEFT JOIN usuarios u ON c.observador_id = u.id
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    LEFT JOIN subcategorias sub ON c.subcategoria_id = sub.id
    LEFT JOIN unidades un ON c.unidade_id = un.id
    LEFT JOIN setores s ON c.setor_id = s.id
    LEFT JOIN cargos cg ON c.cargo_id = cg.id
    LEFT JOIN locais lc ON c.local_id = lc.id
    LEFT JOIN usuarios an ON c.analisado_por = an.id
    WHERE c.id = ?
  `).bind(id).first() as any;

  if (!cartao) return c.json({ error: 'Cartão não encontrado' }, 404);

  if (user.perfil === 'colaborador' && cartao.observador_id !== user.id) {
    return c.json({ error: 'Acesso negado' }, 403);
  }

  const { results: anexos } = await db.prepare('SELECT * FROM anexos WHERE cartao_id = ? ORDER BY criado_em').bind(id).all();
  const { results: historico } = await db.prepare(`
    SELECT h.*, u.nome as usuario_nome FROM historico h
    LEFT JOIN usuarios u ON h.usuario_id = u.id
    WHERE h.cartao_id = ? ORDER BY h.criado_em DESC
  `).bind(id).all();
  const { results: comentarios } = await db.prepare(`
    SELECT co.*, u.nome as usuario_nome, p.nome as perfil_nome FROM comentarios co
    LEFT JOIN usuarios u ON co.usuario_id = u.id
    LEFT JOIN perfis p ON u.perfil_id = p.id
    WHERE co.cartao_id = ? ${user.perfil === 'colaborador' ? 'AND co.interno = 0' : ''}
    ORDER BY co.criado_em
  `).bind(id).all();
  const { results: planos } = await db.prepare(`
    SELECT pa.*, u.nome as criado_por_nome,
      (SELECT json_group_array(json_object('id', r.id, 'nome', r.nome, 'email', r.email, 'setor', r.setor))
       FROM responsaveis_acao r WHERE r.plano_id = pa.id) as responsaveis
    FROM planos_acao pa
    LEFT JOIN usuarios u ON pa.criado_por = u.id
    WHERE pa.cartao_id = ?
  `).bind(id).all();

  return c.json({ ...cartao, anexos, historico, comentarios, planos });
});

cartoes.patch('/:id/analisar', async (c) => {
  const user = c.get('user');
  if (!['tecnico_ehs', 'admin'].includes(user.perfil)) {
    return c.json({ error: 'Acesso não autorizado' }, 403);
  }

  const db = c.env.DB;
  const { id } = c.req.param();
  const { status, justificativa, acao_imediata_ehs, prioridade } = await c.req.json();

  if (!['aprovado', 'rejeitado', 'devolvido', 'em_tratativa'].includes(status)) {
    return c.json({ error: 'Status inválido' }, 400);
  }

  await db.prepare(`
    UPDATE cartoes SET status = ?, justificativa_analise = ?, acao_imediata_ehs = ?,
    prioridade = ?, analisado_por = ?, data_analise = CURRENT_TIMESTAMP, atualizado_em = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(status, justificativa || null, acao_imediata_ehs || null, prioridade || 'media', user.id, id).run();

  const descricoes: Record<string, string> = {
    'aprovado': 'Cartão aprovado pela equipe EHS',
    'rejeitado': 'Cartão rejeitado pela equipe EHS',
    'devolvido': 'Cartão devolvido para complemento',
    'em_tratativa': 'Cartão em tratativa pela equipe EHS'
  };

  await db.prepare(`INSERT INTO historico (cartao_id, usuario_id, tipo_evento, descricao) VALUES (?, ?, ?, ?)`)
    .bind(id, user.id, 'analise', descricoes[status] + (justificativa ? `: ${justificativa}` : '')).run();

  return c.json({ success: true });
});

cartoes.post('/:id/comentarios', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const { id } = c.req.param();
  const { texto, interno } = await c.req.json();

  if (!texto) return c.json({ error: 'Texto obrigatório' }, 400);

  await db.prepare('INSERT INTO comentarios (cartao_id, usuario_id, texto, interno) VALUES (?, ?, ?, ?)')
    .bind(id, user.id, texto, interno && user.perfil !== 'colaborador' ? 1 : 0).run();

  await db.prepare('INSERT INTO historico (cartao_id, usuario_id, tipo_evento, descricao) VALUES (?, ?, ?, ?)')
    .bind(id, user.id, 'comentario', 'Comentário adicionado').run();

  return c.json({ success: true });
});

cartoes.get('/dashboard/stats', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;

  const safeAll = async (sql: string, binds: any[] = []): Promise<any[]> => {
    try {
      const { results } = await db.prepare(sql).bind(...binds).all();
      return results as any[];
    } catch (_) { return []; }
  };
  const safeFirst = async (sql: string, binds: any[] = []): Promise<any> => {
    try { return await db.prepare(sql).bind(...binds).first(); } catch (_) { return null; }
  };

  let whereUser = '';
  const params: any[] = [];
  if (user.perfil === 'colaborador') {
    whereUser = 'WHERE observador_id = ?';
    params.push(user.id);
  }
  const andWhere = whereUser ? whereUser.replace('WHERE', 'AND') : '';

  const stats = await safeFirst(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'pendente' THEN 1 ELSE 0 END) as pendentes,
      SUM(CASE WHEN status = 'em_analise' THEN 1 ELSE 0 END) as em_analise,
      SUM(CASE WHEN status = 'aprovado' THEN 1 ELSE 0 END) as aprovados,
      SUM(CASE WHEN status = 'rejeitado' THEN 1 ELSE 0 END) as rejeitados,
      SUM(CASE WHEN status = 'devolvido' THEN 1 ELSE 0 END) as devolvidos,
      SUM(CASE WHEN status = 'concluido' THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN tipo_observacao = 'positiva' THEN 1 ELSE 0 END) as positivas,
      SUM(CASE WHEN DATE(criado_em) = DATE('now') THEN 1 ELSE 0 END) as hoje,
      SUM(CASE WHEN DATE(criado_em) >= DATE('now', '-7 days') THEN 1 ELSE 0 END) as semana,
      SUM(CASE WHEN DATE(criado_em) >= DATE('now', '-30 days') THEN 1 ELSE 0 END) as mes
    FROM cartoes ${whereUser}
  `, params);

  const por_categoria = await safeAll(`
    SELECT cat.nome, cat.cor, cat.icone, COUNT(*) as quantidade
    FROM cartoes c
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    ${whereUser} GROUP BY c.categoria_id ORDER BY quantidade DESC
  `, params);

  const por_status = await safeAll(
    `SELECT status, COUNT(*) as quantidade FROM cartoes ${whereUser} GROUP BY status`, params
  );

  const planos_stats_arr = await safeAll(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'aberto' THEN 1 ELSE 0 END) as abertos,
      SUM(CASE WHEN status = 'em_andamento' THEN 1 ELSE 0 END) as em_andamento,
      SUM(CASE WHEN status = 'concluido' THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN status = 'vencido' OR (prazo < DATE('now') AND status != 'concluido') THEN 1 ELSE 0 END) as vencidos
    FROM planos_acao
  `);

  const por_mes = await safeAll(`
    SELECT strftime('%Y-%m', criado_em) as mes,
      COUNT(*) as quantidade,
      SUM(CASE WHEN tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN tipo_observacao = 'positiva' THEN 1 ELSE 0 END) as positivas,
      SUM(CASE WHEN status = 'concluido' THEN 1 ELSE 0 END) as concluidos
    FROM cartoes ${whereUser}
    GROUP BY mes ORDER BY mes DESC LIMIT 12
  `, params);

  const por_tipo = await safeAll(
    `SELECT tipo_observacao, COUNT(*) as quantidade FROM cartoes ${whereUser} GROUP BY tipo_observacao`, params
  );

  const por_unidade = await safeAll(`
    SELECT un.nome, COALESCE(un.uf,'') as uf, COUNT(*) as quantidade,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.status = 'concluido' THEN 1 ELSE 0 END) as concluidos
    FROM cartoes c
    LEFT JOIN unidades un ON c.unidade_id = un.id
    WHERE un.id IS NOT NULL ${andWhere}
    GROUP BY c.unidade_id ORDER BY quantidade DESC LIMIT 10
  `, params);

  const por_uf = await safeAll(`
    SELECT COALESCE(un.uf, 'N/I') as estado, COUNT(*) as quantidade,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos
    FROM cartoes c
    LEFT JOIN unidades un ON c.unidade_id = un.id
    ${whereUser}
    GROUP BY estado ORDER BY quantidade DESC
  `, params);

  const por_local = await safeAll(`
    SELECT l.nome, COUNT(*) as quantidade,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos
    FROM cartoes c
    LEFT JOIN locais l ON c.local_id = l.id
    WHERE l.id IS NOT NULL ${andWhere}
    GROUP BY c.local_id ORDER BY quantidade DESC LIMIT 8
  `, params);

  const por_area = await safeAll(`
    SELECT COALESCE(l.nome, c.local_ocorrencia, 'Não informado') as nome, COUNT(*) as quantidade,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos
    FROM cartoes c
    LEFT JOIN locais l ON c.local_id = l.id
    WHERE (l.id IS NOT NULL OR c.local_ocorrencia IS NOT NULL) ${andWhere}
    GROUP BY nome ORDER BY quantidade DESC LIMIT 8
  `, params);

  const por_setor = await safeAll(`
    SELECT s.nome, COUNT(*) as quantidade,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.status = 'concluido' THEN 1 ELSE 0 END) as concluidos
    FROM cartoes c
    LEFT JOIN setores s ON c.setor_id = s.id
    WHERE s.id IS NOT NULL ${andWhere}
    GROUP BY c.setor_id ORDER BY quantidade DESC LIMIT 8
  `, params);

  const por_cargo = await safeAll(`
    SELECT cg.nome, COUNT(*) as quantidade,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos
    FROM cartoes c
    LEFT JOIN cargos cg ON c.cargo_id = cg.id
    WHERE cg.id IS NOT NULL ${andWhere}
    GROUP BY c.cargo_id ORDER BY quantidade DESC LIMIT 8
  `, params);

  const por_turno = await safeAll(`
    SELECT turno, COUNT(*) as quantidade,
      SUM(CASE WHEN tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos
    FROM cartoes
    WHERE turno IS NOT NULL ${andWhere}
    GROUP BY turno ORDER BY quantidade DESC
  `, params);

  const tempo_resolucao = await safeAll(`
    SELECT strftime('%Y-%m', criado_em) as mes,
      ROUND(AVG(JULIANDAY(atualizado_em) - JULIANDAY(criado_em)), 1) as media_dias
    FROM cartoes
    WHERE status = 'concluido' ${andWhere}
    GROUP BY mes ORDER BY mes DESC LIMIT 6
  `, params);

  const setores_criticos = await safeAll(`
    SELECT s.nome as setor, un.nome as unidade, COALESCE(un.uf,'') as estado,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao = 'risco' THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.status NOT IN ('concluido','aprovado') THEN 1 ELSE 0 END) as pendentes
    FROM cartoes c
    LEFT JOIN setores s ON c.setor_id = s.id
    LEFT JOIN unidades un ON c.unidade_id = un.id
    WHERE s.id IS NOT NULL AND c.tipo_observacao = 'risco' ${andWhere}
    GROUP BY c.setor_id ORDER BY riscos DESC LIMIT 5
  `, params);

  const metas_indicadores = await safeAll(`
    SELECT
      m.id, m.tipo, m.referencia_id, COALESCE(m.uf_ref,'') as uf_ref,
      m.periodo_inicio, m.periodo_fim,
      m.quantidade_meta, m.descricao,
      CASE
        WHEN m.tipo = 'unidade' THEN un.nome
        WHEN m.tipo = 'setor'   THEN s.nome
        WHEN m.tipo = 'uf'      THEN COALESCE(m.uf_ref,'')
        ELSE 'Corporativa'
      END as referencia_nome,
      (SELECT COUNT(*) FROM cartoes c2
       WHERE DATE(c2.criado_em) BETWEEN m.periodo_inicio AND m.periodo_fim
      ) as realizado
    FROM metas m
    LEFT JOIN unidades un ON m.tipo = 'unidade' AND m.referencia_id = un.id
    LEFT JOIN setores s   ON m.tipo = 'setor'   AND m.referencia_id = s.id
    WHERE m.ativo = 1
      AND DATE('now') BETWEEN m.periodo_inicio AND m.periodo_fim
    ORDER BY m.tipo, referencia_nome
  `);

  return c.json({
    stats, por_categoria, por_status,
    planos_stats: planos_stats_arr[0] || null, por_mes,
    por_unidade, por_uf, por_local, por_area, por_setor, por_cargo,
    por_turno, por_tipo, tempo_resolucao, setores_criticos,
    metas_indicadores
  });
});

cartoes.get('/hierarquia/ufs', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare(
    `SELECT DISTINCT uf FROM unidades ORDER BY uf`
  ).all();
  return c.json({ ufs: (results as any[]).map(r => r.uf) });
});

cartoes.get('/hierarquia/unidades', async (c) => {
  const db = c.env.DB;
  const { uf } = c.req.query();
  let q = `SELECT id, uf, nome FROM unidades`;
  const params: any[] = [];
  if (uf) { q += ` WHERE uf = ?`; params.push(uf); }
  q += ` ORDER BY nome`;
  const { results } = await db.prepare(q).bind(...params).all();
  return c.json({ unidades: results });
});

cartoes.get('/hierarquia/setores', async (c) => {
  const db = c.env.DB;
  const { unidade_id } = c.req.query();
  if (!unidade_id) {
    const { results } = await db.prepare(`SELECT id, nome FROM setores ORDER BY nome`).all();
    return c.json({ setores: results });
  }
  const { results } = await db.prepare(`
    SELECT DISTINCT s.id, s.nome
    FROM setores s
    JOIN unidade_setor_cargo usc ON usc.setor_id = s.id
    WHERE usc.unidade_id = ?
    ORDER BY s.nome
  `).bind(parseInt(unidade_id)).all();
  return c.json({ setores: results });
});

cartoes.get('/hierarquia/cargos', async (c) => {
  const db = c.env.DB;
  const { unidade_id, setor_id } = c.req.query();
  if (!unidade_id && !setor_id) {
    const { results } = await db.prepare(`SELECT id, nome FROM cargos ORDER BY nome`).all();
    return c.json({ cargos: results });
  }
  let q = `
    SELECT DISTINCT c.id, c.nome
    FROM cargos c
    JOIN unidade_setor_cargo usc ON usc.cargo_id = c.id
    WHERE 1=1
  `;
  const params: any[] = [];
  if (unidade_id) { q += ` AND usc.unidade_id = ?`; params.push(parseInt(unidade_id)); }
  if (setor_id)   { q += ` AND usc.setor_id = ?`;   params.push(parseInt(setor_id)); }
  q += ` ORDER BY c.nome`;
  const { results } = await db.prepare(q).bind(...params).all();
  return c.json({ cargos: results });
});

cartoes.get('/hierarquia/locais', async (c) => {
  const db = c.env.DB;
  const { unidade_id } = c.req.query();
  if (!unidade_id) {
    const { results } = await db.prepare(`SELECT id, nome FROM locais ORDER BY nome`).all();
    return c.json({ locais: results });
  }
  const { results } = await db.prepare(`
    SELECT l.id, l.nome
    FROM locais l
    JOIN unidade_local ul ON ul.local_id = l.id
    WHERE ul.unidade_id = ?
    ORDER BY l.nome
  `).bind(parseInt(unidade_id)).all();
  return c.json({ locais: results });
});

cartoes.get('/dashboard/v2', async (c) => {
  const user = c.get('user');
  const db   = c.env.DB;

  const { periodo = '12m', uf, unidade_id, setor_id, area } = c.req.query();

  const periodoSql: Record<string, string> = {
    '7d':  `DATE('now', '-7 days')`,
    '30d': `DATE('now', '-30 days')`,
    '90d': `DATE('now', '-90 days')`,
    '6m':  `DATE('now', '-6 months')`,
    '12m': `DATE('now', '-12 months')`,
    'ano': `DATE('now','start of year')`,
  };
  const dataCorte = periodoSql[periodo] ?? periodoSql['12m'];

  const conditions: string[] = [`DATE(c.data_ocorrencia) >= ${dataCorte}`];
  const p: any[] = [];
  if (user.perfil === 'colaborador') { conditions.push('c.observador_id = ?'); p.push(user.id); }
  if (uf)          { conditions.push('(c.uf = ? OR un.uf = ?)'); p.push(uf, uf); }
  if (unidade_id)  { conditions.push('c.unidade_id = ?'); p.push(parseInt(unidade_id)); }
  if (setor_id)    { conditions.push('c.setor_id = ?'); p.push(parseInt(setor_id)); }
  if (area)        { conditions.push('c.area_impactada = ?'); p.push(area); }

  const baseJoin = `FROM cartoes c LEFT JOIN unidades un ON c.unidade_id = un.id`;
  const WHERE    = `WHERE ${conditions.join(' AND ')}`;

  const condNoArea = conditions.filter(x => !x.includes('area_impactada'));
  const pNoArea    = p.filter((_, i) => {
    const cond = conditions[i];
    return cond === undefined || !cond.includes('area_impactada');
  });
  const condNA: string[] = [`DATE(c.data_ocorrencia) >= ${dataCorte}`];
  const pNA: any[] = [];
  if (user.perfil === 'colaborador') { condNA.push('c.observador_id = ?'); pNA.push(user.id); }
  if (uf)         { condNA.push('(c.uf = ? OR un.uf = ?)'); pNA.push(uf, uf); }
  if (unidade_id) { condNA.push('c.unidade_id = ?'); pNA.push(parseInt(unidade_id)); }
  if (setor_id)   { condNA.push('c.setor_id = ?'); pNA.push(parseInt(setor_id)); }
  const WHERE_NA = `WHERE ${condNA.join(' AND ')}`;

  const safeAllV2 = async (sql: string, binds: any[] = []): Promise<any[]> => {
    try {
      const { results } = await db.prepare(sql).bind(...binds).all();
      return results as any[];
    } catch (_) { return []; }
  };
  const safeFirstV2 = async (sql: string, binds: any[] = []): Promise<any> => {
    try { return await db.prepare(sql).bind(...binds).first(); } catch (_) { return null; }
  };

  const kpis = await safeFirstV2(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.tipo_observacao='positiva' THEN 1 ELSE 0 END) as positivas,
      SUM(CASE WHEN c.area_impactada='seguranca_saude' THEN 1 ELSE 0 END) as seg_saude,
      SUM(CASE WHEN c.area_impactada='meio_ambiente'   THEN 1 ELSE 0 END) as meio_ambiente,
      SUM(CASE WHEN c.prioridade='critica' AND c.tipo_observacao='risco' THEN 1 ELSE 0 END) as criticos,
      SUM(CASE WHEN c.prioridade='alta'    AND c.tipo_observacao='risco' THEN 1 ELSE 0 END) as alta_prioridade,
      SUM(CASE WHEN c.status='pendente'   THEN 1 ELSE 0 END) as pendentes,
      SUM(CASE WHEN c.status='em_analise' THEN 1 ELSE 0 END) as em_analise,
      SUM(CASE WHEN c.status='concluido'  THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN c.status='aprovado'   THEN 1 ELSE 0 END) as aprovados,
      SUM(CASE WHEN c.status='em_tratativa' THEN 1 ELSE 0 END) as em_tratativa,
      SUM(CASE WHEN c.status='pendente' AND c.tipo_observacao='risco'
               AND c.prioridade IN ('critica','alta')
               AND JULIANDAY('now') - JULIANDAY(c.data_ocorrencia) > 2
          THEN 1 ELSE 0 END) as criticos_atrasados,
      SUM(CASE WHEN DATE(c.data_ocorrencia) = DATE('now') THEN 1 ELSE 0 END) as hoje,
      SUM(CASE WHEN DATE(c.data_ocorrencia) >= DATE('now','-7 days') THEN 1 ELSE 0 END) as semana
    ${baseJoin} ${WHERE}
  `, p);

  const evolucao_mensal = await safeAllV2(`
    SELECT
      strftime('%Y-%m', c.data_ocorrencia) as mes,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.tipo_observacao='positiva' THEN 1 ELSE 0 END) as positivas,
      SUM(CASE WHEN c.status='concluido' THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN c.prioridade='critica' THEN 1 ELSE 0 END) as criticos,
      0 as acidentes_oc,
      0 as quase_acidentes_oc
    ${baseJoin} ${WHERE_NA}
    GROUP BY mes ORDER BY mes DESC LIMIT 12
  `, pNA);

  const split_area_mes = await safeAllV2(`
    SELECT
      strftime('%Y-%m', c.data_ocorrencia) as mes,
      c.area_impactada as area,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco' THEN 1 ELSE 0 END) as riscos
    ${baseJoin} ${WHERE_NA}
    GROUP BY mes, c.area_impactada ORDER BY mes DESC LIMIT 24
  `, pNA);

  const por_uf = await safeAllV2(`
    SELECT
      COALESCE(un.uf, 'N/I') as estado,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.tipo_observacao='positiva' THEN 1 ELSE 0 END) as positivas,
      SUM(CASE WHEN c.status='concluido'         THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN c.prioridade='critica'       THEN 1 ELSE 0 END) as criticos
    ${baseJoin} ${WHERE_NA}
    GROUP BY estado ORDER BY total DESC
  `, pNA);

  const por_unidade = await safeAllV2(`
    SELECT
      un.nome, un.uf,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.status='concluido'         THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN c.prioridade='critica'       THEN 1 ELSE 0 END) as criticos
    ${baseJoin} ${WHERE}
    AND un.id IS NOT NULL
    GROUP BY c.unidade_id ORDER BY total DESC LIMIT 15
  `, p);

  const por_setor = await safeAllV2(`
    SELECT
      s.nome, s.id as setor_id,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.status='concluido'         THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN c.prioridade='critica'       THEN 1 ELSE 0 END) as criticos,
      SUM(CASE WHEN c.status='pendente'          THEN 1 ELSE 0 END) as pendentes
    ${baseJoin}
    LEFT JOIN setores s ON c.setor_id = s.id
    ${WHERE} AND s.id IS NOT NULL
    GROUP BY c.setor_id ORDER BY total DESC LIMIT 15
  `, p);

  const por_local = await safeAllV2(`
    SELECT
      l.nome, l.id as local_id,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.status='concluido'         THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN c.prioridade='critica'       THEN 1 ELSE 0 END) as criticos
    ${baseJoin}
    LEFT JOIN locais l ON c.local_id = l.id
    ${WHERE} AND l.id IS NOT NULL
    GROUP BY c.local_id ORDER BY total DESC LIMIT 20
  `, p);

  const por_categoria = await safeAllV2(`
    SELECT
      cat.id, cat.nome, cat.cor, cat.icone,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco'    THEN 1 ELSE 0 END) as riscos,
      SUM(CASE WHEN c.tipo_observacao='positiva' THEN 1 ELSE 0 END) as positivas
    ${baseJoin}
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    ${WHERE}
    GROUP BY c.categoria_id ORDER BY total DESC
  `, p);

  const por_subcategoria = await safeAllV2(`
    SELECT
      sub.id, sub.nome, cat.nome as categoria_nome, cat.cor as categoria_cor,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco' THEN 1 ELSE 0 END) as riscos
    ${baseJoin}
    LEFT JOIN subcategorias sub ON c.subcategoria_id = sub.id
    LEFT JOIN categorias cat ON sub.categoria_id = cat.id
    ${WHERE} AND sub.id IS NOT NULL
    GROUP BY c.subcategoria_id ORDER BY riscos DESC, total DESC LIMIT 12
  `, p);

  const heatmap_turno_cat = await safeAllV2(`
    SELECT
      CASE
        WHEN LOWER(TRIM(c.turno)) IN ('a','turno a','manhã','manha','morning') THEN 'Manhã'
        WHEN LOWER(TRIM(c.turno)) IN ('b','turno b','tarde','afternoon')       THEN 'Tarde'
        WHEN LOWER(TRIM(c.turno)) IN ('c','turno c','noite','noturno','night') THEN 'Noite'
        ELSE 'Outros'
      END as turno_norm,
      cat.nome as categoria,
      cat.cor as categoria_cor,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco' THEN 1 ELSE 0 END) as riscos
    ${baseJoin}
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    ${WHERE} AND c.turno IS NOT NULL AND cat.id IS NOT NULL AND c.categoria_id IN (1,2,3)
    GROUP BY turno_norm, c.categoria_id
    ORDER BY turno_norm, total DESC
  `, p);

  const por_cargo = await safeAllV2(`
    SELECT
      cg.nome, cg.id as cargo_id,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='risco' THEN 1 ELSE 0 END) as riscos
    ${baseJoin}
    LEFT JOIN cargos cg ON c.cargo_id = cg.id
    ${WHERE} AND cg.id IS NOT NULL
    GROUP BY c.cargo_id ORDER BY total DESC LIMIT 10
  `, p);

  const tempo_por_setor = await safeAllV2(`
    SELECT
      s.nome,
      COUNT(*) as total,
      ROUND(AVG(JULIANDAY(c.atualizado_em) - JULIANDAY(c.criado_em)), 1) as media_dias,
      MIN(JULIANDAY(c.atualizado_em) - JULIANDAY(c.criado_em)) as min_dias,
      MAX(JULIANDAY(c.atualizado_em) - JULIANDAY(c.criado_em)) as max_dias
    ${baseJoin}
    LEFT JOIN setores s ON c.setor_id = s.id
    ${WHERE} AND c.status = 'concluido' AND s.id IS NOT NULL
    GROUP BY c.setor_id HAVING total >= 1
    ORDER BY media_dias DESC LIMIT 10
  `, p);

  const planos = await safeFirstV2(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN pa.status='aberto'       THEN 1 ELSE 0 END) as abertos,
      SUM(CASE WHEN pa.status='em_andamento' THEN 1 ELSE 0 END) as em_andamento,
      SUM(CASE WHEN pa.status='concluido'    THEN 1 ELSE 0 END) as concluidos,
      SUM(CASE WHEN pa.status='vencido' OR (pa.prazo < DATE('now') AND pa.status != 'concluido')
          THEN 1 ELSE 0 END) as vencidos,
      SUM(CASE WHEN pa.prioridade='critica'  THEN 1 ELSE 0 END) as criticos,
      ROUND(AVG(CASE WHEN pa.status='concluido'
        THEN JULIANDAY(pa.data_conclusao) - JULIANDAY(pa.criado_em) END), 1) as media_dias_conclusao,
      SUM(CASE WHEN pa.prazo < DATE('now') AND pa.status != 'concluido'
               AND pa.prioridade IN ('critica','alta') THEN 1 ELSE 0 END) as criticos_vencidos
    FROM planos_acao pa
  `);

  const planos_por_setor = await safeAllV2(`
    SELECT
      s.nome as setor,
      COUNT(*) as total_vencidos,
      SUM(CASE WHEN pa.prioridade='critica' THEN 1 ELSE 0 END) as criticos
    FROM planos_acao pa
    LEFT JOIN cartoes c ON pa.cartao_id = c.id
    LEFT JOIN setores s ON c.setor_id = s.id
    WHERE (pa.status='vencido' OR (pa.prazo < DATE('now') AND pa.status != 'concluido'))
      AND s.id IS NOT NULL
    GROUP BY c.setor_id ORDER BY total_vencidos DESC LIMIT 8
  `);

  const fila_critica = await safeAllV2(`
    SELECT
      c.numero, c.descricao, c.prioridade, c.status, c.criado_em,
      ROUND(JULIANDAY('now') - JULIANDAY(c.criado_em), 0) as dias_aberto,
      cat.nome as categoria, cat.cor as categoria_cor,
      s.nome as setor, un.nome as unidade,
      l.nome as local_nome
    ${baseJoin}
    LEFT JOIN categorias cat ON c.categoria_id = cat.id
    LEFT JOIN setores s ON c.setor_id = s.id
    LEFT JOIN locais l ON c.local_id = l.id
    ${WHERE}
      AND c.tipo_observacao = 'risco'
      AND c.prioridade IN ('critica','alta')
      AND c.status NOT IN ('concluido','aprovado','rejeitado')
    ORDER BY c.prioridade DESC, dias_aberto DESC LIMIT 10
  `, p);

  const ocorrencias_kpis = await safeFirstV2(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN tipo='acidente'      THEN 1 ELSE 0 END) as acidentes,
      SUM(CASE WHEN tipo='quase_acidente' THEN 1 ELSE 0 END) as quase_acidentes,
      SUM(CASE WHEN afastamento=1        THEN 1 ELSE 0 END) as com_afastamento,
      SUM(COALESCE(dias_afastamento, 0)) as total_dias_afastamento,
      0 as natureza_pessoal,
      0 as natureza_material,
      0 as natureza_ambiental
    FROM ocorrencias
    WHERE DATE(criado_em) >= ${dataCorte}
  `);

  const ocorrencias_por_mes = await safeAllV2(`
    SELECT
      strftime('%Y-%m', criado_em) as mes,
      COUNT(*) as total,
      SUM(CASE WHEN tipo='acidente'       THEN 1 ELSE 0 END) as acidentes,
      SUM(CASE WHEN tipo='quase_acidente' THEN 1 ELSE 0 END) as quase_acidentes,
      SUM(CASE WHEN afastamento=1         THEN 1 ELSE 0 END) as com_afastamento
    FROM ocorrencias
    WHERE DATE(criado_em) >= ${dataCorte}
    GROUP BY mes ORDER BY mes DESC LIMIT 12
  `);

  const ocorrencias_por_setor = await safeAllV2(`
    SELECT
      s.nome as setor,
      COUNT(*) as total,
      SUM(CASE WHEN o.tipo='acidente'       THEN 1 ELSE 0 END) as acidentes,
      SUM(CASE WHEN o.tipo='quase_acidente' THEN 1 ELSE 0 END) as quase_acidentes,
      SUM(COALESCE(o.dias_afastamento, 0))  as dias_afastamento
    FROM ocorrencias o
    LEFT JOIN setores s ON o.setor_id = s.id
    WHERE DATE(o.criado_em) >= ${dataCorte} AND s.id IS NOT NULL
    GROUP BY o.setor_id ORDER BY total DESC LIMIT 10
  `);

  const metas_vigentes = await safeAllV2(`
    SELECT
      m.id, m.tipo, m.referencia_id, COALESCE(m.uf_ref,'') as uf_ref,
      m.periodo_inicio, m.periodo_fim, m.quantidade_meta, m.descricao,
      CASE
        WHEN m.tipo='unidade' THEN un.nome
        WHEN m.tipo='setor'   THEN s.nome
        WHEN m.tipo='uf'      THEN COALESCE(m.uf_ref,'')
        ELSE 'Corporativa'
      END as referencia_nome,
      (SELECT COUNT(*) FROM cartoes c2
       WHERE DATE(c2.data_ocorrencia) BETWEEN m.periodo_inicio AND m.periodo_fim
         AND CASE
           WHEN m.tipo='unidade' THEN c2.unidade_id = m.referencia_id
           WHEN m.tipo='setor'   THEN c2.setor_id   = m.referencia_id
           ELSE 1=1
         END
      ) as realizado
    FROM metas m
    LEFT JOIN unidades un ON m.tipo='unidade' AND m.referencia_id=un.id
    LEFT JOIN setores   s  ON m.tipo='setor'   AND m.referencia_id=s.id
    WHERE m.ativo=1 AND DATE('now') BETWEEN m.periodo_inicio AND m.periodo_fim
    ORDER BY m.tipo, referencia_nome
  `);

  const positividade_mensal = await safeAllV2(`
    SELECT
      strftime('%Y-%m', c.data_ocorrencia) as mes,
      COUNT(*) as total,
      SUM(CASE WHEN c.tipo_observacao='positiva' THEN 1 ELSE 0 END) as positivas,
      ROUND(100.0 * SUM(CASE WHEN c.tipo_observacao='positiva' THEN 1 ELSE 0 END) / COUNT(*), 1) as pct_positivas
    ${baseJoin} ${WHERE_NA}
    GROUP BY mes ORDER BY mes DESC LIMIT 12
  `, pNA);

  const bird = await safeFirstV2(`
    SELECT
      SUM(CASE WHEN c.categoria_id = 1 THEN 1 ELSE 0 END) as atos_inseguros,
      SUM(CASE WHEN c.categoria_id = 2 THEN 1 ELSE 0 END) as condicoes_inseguras,
      SUM(CASE WHEN c.categoria_id = 4 THEN 1 ELSE 0 END) as quase_acidente,
      SUM(CASE WHEN c.categoria_id = 5 AND COALESCE(c.gravidade_acidente,'leve') IN ('leve','moderada') THEN 1 ELSE 0 END) as acidente_leve,
      SUM(CASE WHEN c.categoria_id = 5 AND c.gravidade_acidente = 'grave' THEN 1 ELSE 0 END) as acidente_grave,
      SUM(CASE WHEN c.categoria_id = 5 AND c.gravidade_acidente = 'fatal' THEN 1 ELSE 0 END) as fatalidade,
      SUM(CASE WHEN c.categoria_id = 5 AND c.gravidade_acidente IS NULL THEN 1 ELSE 0 END) as acidente_sem_gravidade
    ${baseJoin} ${WHERE}
  `, p);

  const birdRef = { fatalidade: 1, acidente_grave: 30, acidente_leve: 300,
                    quase_acidente: 3000, condicoes_inseguras: 15000, atos_inseguros: 15000 };

  return c.json({
    filtros: { periodo, uf: uf||null, unidade_id: unidade_id||null, setor_id: setor_id||null, area: area||null },
    kpis,
    evolucao_mensal,
    split_area_mes,
    por_uf,
    por_unidade,
    por_setor,
    por_local,
    por_categoria,
    por_subcategoria,
    heatmap_turno_cat,
    por_cargo,
    tempo_por_setor,
    planos,
    planos_por_setor,
    fila_critica,
    ocorrencias_kpis,
    ocorrencias_por_mes,
    ocorrencias_por_setor,
    metas_vigentes,
    positividade_mensal,
    bird,
    bird_ref: birdRef,
  });
});

cartoes.get('/hierarquia/all', async (c) => {
  const db = c.env.DB;
  const [ufsR, unidadesR, setoresR, cargosR, locaisR, uscSetorR, uscCargoR, ulR] = await Promise.all([
    db.prepare(`SELECT DISTINCT uf FROM unidades ORDER BY uf`).all(),
    db.prepare(`SELECT id, uf, nome FROM unidades ORDER BY uf, nome`).all(),
    db.prepare(`SELECT id, nome FROM setores ORDER BY nome`).all(),
    db.prepare(`SELECT id, nome FROM cargos ORDER BY nome`).all(),
    db.prepare(`SELECT id, nome FROM locais ORDER BY nome`).all(),
    db.prepare(`SELECT DISTINCT unidade_id, setor_id FROM unidade_setor_cargo ORDER BY unidade_id, setor_id`).all(),
    db.prepare(`SELECT DISTINCT setor_id, cargo_id FROM unidade_setor_cargo ORDER BY setor_id, cargo_id`).all(),
    db.prepare(`SELECT DISTINCT unidade_id, local_id FROM unidade_local`).all(),
  ]);

  const uscSetor = uscSetorR.results as any[];
  const uscCargo = uscCargoR.results as any[];

  return c.json({
    ufs: (ufsR.results as any[]).map(r => r.uf),
    unidades: unidadesR.results,
    setores: setoresR.results,
    cargos: cargosR.results,
    locais: locaisR.results,
    unidade_setor_cargo: uscSetor,
    setor_cargo: uscCargo,
    unidade_local: ulR.results,
  });
});

export default cartoes;

