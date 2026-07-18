import { Hono } from 'hono';
import { hashPassword, verifyPassword, createToken, generateCartaoNumber } from '../utils/auth';

type Bindings = { DB: D1Database };
const auth = new Hono<{ Bindings: Bindings }>();

auth.post('/login', async (c) => {
  try {
    const { login, senha } = await c.req.json();
    if (!login || !senha) return c.json({ error: 'Login e senha obrigatórios' }, 400);

    const db = c.env.DB;
    const loginClean = login.replace(/[.\-\/]/g, '').trim();

    const user = await db.prepare(`
      SELECT u.*, p.nome as perfil_nome, un.nome as unidade_nome, ar.nome as area_nome
      FROM usuarios u
      LEFT JOIN perfis p ON u.perfil_id = p.id
      LEFT JOIN unidades un ON u.unidade_id = un.id
      LEFT JOIN areas ar ON u.area_id = ar.id
      WHERE (REPLACE(REPLACE(u.cpf,'.',''),'-','') = ? OR u.matricula = ?) AND u.ativo = 1
    `).bind(loginClean, login.trim().toUpperCase()).first() as any;

    if (!user) return c.json({ error: 'Usuário não encontrado' }, 401);

    let unidade_uf = '';
    if (user.unidade_id) {
      try {
        const un = await db.prepare('SELECT uf FROM unidades WHERE id = ?').bind(user.unidade_id).first() as any;
        unidade_uf = un?.uf || '';
      } catch (_) {   }
    }

    if (user.bloqueado_ate && new Date(user.bloqueado_ate) > new Date()) {
      return c.json({ error: 'Conta bloqueada temporariamente. Tente novamente em 15 minutos.' }, 423);
    }

    const senhaValida = await verifyPassword(senha, user.senha_hash);

    if (!senhaValida) {
      const tentativas = (user.tentativas_login || 0) + 1;
      let bloqueadoAte = null;
      if (tentativas >= 5) {
        const now = new Date();
        now.setMinutes(now.getMinutes() + 15);
        bloqueadoAte = now.toISOString();
      }
      await db.prepare('UPDATE usuarios SET tentativas_login = ?, bloqueado_ate = ? WHERE id = ?')
        .bind(tentativas, bloqueadoAte, user.id).run();
      return c.json({ error: 'Senha incorreta', tentativas_restantes: Math.max(0, 5 - tentativas) }, 401);
    }

    await db.prepare('UPDATE usuarios SET tentativas_login = 0, bloqueado_ate = NULL, ultimo_login = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(user.id).run();

    await db.prepare('INSERT INTO auditoria (usuario_id, acao, dados) VALUES (?, ?, ?)')
      .bind(user.id, 'login', JSON.stringify({ ip: c.req.header('CF-Connecting-IP') })).run();

    const token = await createToken({
      id: user.id,
      nome: user.nome,
      cpf: user.cpf,
      matricula: user.matricula,
      email: user.email,
      perfil: user.perfil_nome,
      perfil_id: user.perfil_id,
      unidade_id: user.unidade_id,
      area_id: user.area_id,
      primeiro_acesso: user.primeiro_acesso
    });

    return c.json({
      token,
      usuario: {
        id: user.id,
        nome: user.nome,
        matricula: user.matricula,
        email: user.email,
        perfil: user.perfil_nome,
        perfil_id: user.perfil_id,
        primeiro_acesso: user.primeiro_acesso === 1,
        unidade_id: user.unidade_id,
        unidade_nome: user.unidade_nome,
        unidade_uf: unidade_uf,
        area_id: user.area_id,
        area_nome: user.area_nome
      }
    });
  } catch (e: any) {
    return c.json({ error: 'Erro no login: ' + e.message }, 500);
  }
});

auth.post('/primeiro-acesso', async (c) => {
  try {
    const { login, senha, confirmar_senha } = await c.req.json();
    if (!login || !senha) return c.json({ error: 'Dados obrigatórios' }, 400);
    if (senha !== confirmar_senha) return c.json({ error: 'Senhas não conferem' }, 400);
    if (senha.length < 6) return c.json({ error: 'Senha deve ter no mínimo 6 caracteres' }, 400);

    const db = c.env.DB;
    const loginClean = login.replace(/[.\-\/]/g, '').trim();

    const user = await db.prepare(
      'SELECT * FROM usuarios WHERE (REPLACE(REPLACE(cpf,\'.\',\'\'),\'-\',\'\') = ? OR matricula = ?) AND ativo = 1'
    ).bind(loginClean, login.trim().toUpperCase()).first() as any;

    if (!user) return c.json({ error: 'Usuário não encontrado' }, 404);

    const senhaHash = await hashPassword(senha);
    await db.prepare('UPDATE usuarios SET senha_hash = ?, primeiro_acesso = 0, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(senhaHash, user.id).run();

    return c.json({ success: true, message: 'Senha definida com sucesso' });
  } catch (e: any) {
    return c.json({ error: 'Erro: ' + e.message }, 500);
  }
});

auth.post('/registrar', async (c) => {
  try {
    const { nome, cpf, matricula, senha } = await c.req.json();
    if (!nome || (!cpf && !matricula) || !senha) {
      return c.json({ error: 'Dados obrigatórios: nome, CPF ou matrícula, e senha' }, 400);
    }

    const db = c.env.DB;
    const cpfClean = cpf ? cpf.replace(/[.\-]/g, '') : null;

    if (cpfClean) {
      const existe = await db.prepare('SELECT id FROM usuarios WHERE REPLACE(REPLACE(cpf,\'.\',\'\'),\'-\',\'\') = ?')
        .bind(cpfClean).first();
      if (existe) return c.json({ error: 'CPF já cadastrado' }, 409);
    }

    const senhaHash = await hashPassword(senha);
    const result = await db.prepare(`
      INSERT INTO usuarios (nome, cpf, matricula, senha_hash, perfil_id, primeiro_acesso)
      VALUES (?, ?, ?, ?, 1, 0)
    `).bind(nome, cpfClean, matricula?.toUpperCase() || null, senhaHash).run();

    return c.json({ success: true, id: result.meta.last_row_id });
  } catch (e: any) {
    return c.json({ error: 'Erro no cadastro: ' + e.message }, 500);
  }
});

export default auth;
