import { enviarImagem } from "./imagens.js";
import { gerenciarProdutos } from "./admin.js";
async function autenticar(request, env) {
  const authorization = request.headers.get("Authorization");

  if (!env.ADMIN_TOKEN || !authorization) {
    return false;
  }

  if (!authorization.startsWith("Bearer ")) {
    return false;
  }

  const token = authorization.slice(7);
  const encoder = new TextEncoder();

  const recebido = await crypto.subtle.digest("SHA-256", encoder.encode(token));

  const esperado = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(env.ADMIN_TOKEN),
  );

  return crypto.subtle.timingSafeEqual(recebido, esperado);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Proteção da API administrativa
    if (
      url.pathname.startsWith("/api/admin/") ||
      url.pathname === "/api/admin"
    ) {
      if (!(await autenticar(request, env))) {
        return Response.json(
          {
            erro: "Acesso nao autorizado",
          },
          {
            status: 401,
            headers: {
              "Cache-Control": "no-store",
            },
          },
        );
      }

      if (url.pathname === "/api/admin/auth" && request.method === "GET") {
        return Response.json(
          {
            autenticado: true,
          },
          {
            headers: {
              "Cache-Control": "no-store",
            },
          },
        );
      }
      // Upload protegido de imagens
      if (url.pathname === "/api/admin/imagens" && request.method === "POST") {
        return enviarImagem(request, env);
      }
      return gerenciarProdutos(request, env);
    }

    // Verificação do backend
    if (url.pathname === "/api/health") {
      return Response.json({
        status: "online",
        sistema: "ReUseAI",
        versao: "4.0",
      });
    }

    // Consulta dos produtos
    if (url.pathname === "/api/produtos" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          `SELECT id, titulo, imagem, link
                         FROM produtos
                         WHERE status = 'disponivel'
                         ORDER BY id DESC`,
        ).all();

        return Response.json(results);
      } catch (error) {
        console.error(error);

        return Response.json(
          {
            erro: "Falha ao consultar produtos",
          },
          { status: 500 },
        );
      }
    }

    // Consulta das imagens no Workers KV
    if (url.pathname.startsWith("/imagens/") && request.method === "GET") {
      const chave = url.pathname.slice(9);

      const tipos = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
      };

      const extensao = chave.split(".").pop().toLowerCase();

      if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(chave)) {
        return new Response("Nome de imagem invalido", {
          status: 400,
        });
      }

      try {
        const imagem = await env.IMAGENS.get(chave, "arrayBuffer");

        if (imagem === null) {
          return new Response("Imagem nao encontrada", {
            status: 404,
          });
        }

        return new Response(imagem, {
          headers: {
            "Content-Type": tipos[extensao],
            "Cache-Control": "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      } catch (error) {
        console.error(error);

        return new Response("Erro ao consultar imagem", {
          status: 500,
        });
      }
    }

    // Arquivos estáticos do frontend
    return env.ASSETS.fetch(request);
  },
};
