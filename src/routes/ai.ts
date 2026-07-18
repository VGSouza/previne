import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';

type Bindings = {
  DB: D1Database;
  OPENAI_API_KEY: string;
  OPENAI_BASE_URL: string;
};
type Variables = { user: any };

const ai = new Hono<{ Bindings: Bindings; Variables: Variables }>();
ai.use('*', authMiddleware);

ai.post('/melhorar', async (c) => {
  try {
    const { texto, contexto } = await c.req.json();

    if (!texto || texto.trim().length < 5) {
      return c.json({ error: 'Texto muito curto para aprimorar' }, 400);
    }

    const apiKey = c.env.OPENAI_API_KEY;
    const baseUrl = c.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

    if (!apiKey) {
      return c.json({ error: 'API de IA não configurada' }, 503);
    }

    const contextoParte = contexto ? `\nContexto: ${contexto}.` : '';

    const userPrompt = `Corrija erros ortográficos e gramaticais do texto abaixo em português brasileiro. Melhore a clareza e objetividade mantendo o significado original. Não invente informações. Use linguagem profissional para registros de segurança EHS.${contextoParte}

Texto para corrigir:
${texto.trim()}

Responda SOMENTE com o texto corrigido, sem aspas, sem prefixos, sem comentários.`;

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: [
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 600,
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('OpenAI error:', response.status, err);
      return c.json({ error: 'Erro ao processar com IA. Tente novamente.' }, 502);
    }

    const data: any = await response.json();
    const textoMelhorado = (
      data.choices?.[0]?.message?.content ||
      data.choices?.[0]?.text ||
      ''
    ).trim();

    if (!textoMelhorado) {
      console.error('AI empty response:', JSON.stringify(data));
      const fallback = texto.trim().charAt(0).toUpperCase() + texto.trim().slice(1);
      return c.json({ resultado: fallback.endsWith('.') ? fallback : fallback + '.' });
    }

    return c.json({ resultado: textoMelhorado });

  } catch (e: any) {
    console.error('AI route error:', e);
    return c.json({ error: 'Erro interno ao processar IA: ' + e.message }, 500);
  }
});

ai.post('/gerar-descricao', async (c) => {
  try {
    const { categoria, subcategoria, area_impactada, local } = await c.req.json();

    const apiKey = c.env.OPENAI_API_KEY;
    const baseUrl = c.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

    if (!apiKey) {
      return c.json({ error: 'API de IA não configurada' }, 503);
    }

    const tipoArea = area_impactada === 'seguranca_saude' ? 'Segurança e Saúde' : 'Meio Ambiente';

    const userPrompt = `Gere uma descrição objetiva para um Cartão de Observação de Segurança EHS da Previne Medical Care. Área: ${tipoArea}. Categoria: ${categoria || 'Condição Insegura'}. Subcategoria: ${subcategoria || 'Geral'}. Local: ${local || 'Área de produção'}. Escreva 2 frases em português formal, descrevendo uma situação plausível em indústria farmacêutica. Responda apenas com a descrição, sem aspas.`;

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: [
          { role: 'system', content: 'Você é um especialista em EHS e segurança industrial. Gere descrições concisas e profissionais em português.' },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 300,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      return c.json({ error: 'Erro ao processar com IA' }, 502);
    }

    const data: any = await response.json();
    const descricao = data.choices?.[0]?.message?.content?.trim();

    return c.json({ resultado: descricao || '' });

  } catch (e: any) {
    return c.json({ error: 'Erro ao gerar descrição: ' + e.message }, 500);
  }
});

export default ai;
