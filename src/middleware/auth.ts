import { Context, Next } from 'hono';
import { verifyToken } from '../utils/auth';

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Token de autenticação necessário' }, 401);
  }
  
  const token = authHeader.substring(7);
  const payload = await verifyToken(token);
  
  if (!payload) {
    return c.json({ error: 'Token inválido ou expirado' }, 401);
  }
  
  c.set('user', payload);
  await next();
}

export function requirePerfil(...perfis: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    if (!user || !perfis.includes(user.perfil)) {
      return c.json({ error: 'Acesso não autorizado para este perfil' }, 403);
    }
    await next();
  };
}
