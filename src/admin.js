function responder(dados, status = 200) {
  return Response.json(dados, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

// Validação dos dados do produto
function produtoValido(produto) {
  if (!produto || typeof produto !== "object") {
    return false;
  }

  const { titulo, imagem, link, status } = produto;

  if (typeof titulo !== "string" || !titulo.trim() || titulo.length > 250) {
    return false;
  }

  if (
    typeof imagem !== "string" ||
    !/^(assets\/|\/imagens\/)[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(imagem)
  ) {
    return false;
  }

  if (!["disponivel", "vendido", "inativo"].includes(status)) {
    return false;
  }

  try {
    const url = new URL(link);

    return (
      url.protocol === "https:" &&
      (url.hostname === "mercadolivre.com.br" ||
        url.hostname.endsWith(".mercadolivre.com.br") ||
        url.hostname === "meli.la")
    );
  } catch {
    return false;
  }
}

// Limpeza de imagens no Workers KV
async function removerImagemSeSemUso(env, caminho) {
  if (typeof caminho !== "string" || !caminho.startsWith("/imagens/")) {
    return;
  }

  const chave = caminho.slice("/imagens/".length);

  if (!/^[\w-]+\.(jpg|jpeg|png|webp)$/i.test(chave)) {
    return;
  }

  const referencia = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM produtos WHERE imagem = ?",
  )
    .bind(caminho)
    .first();

  if (Number(referencia?.total ?? 0) === 0) {
    await env.IMAGENS.delete(chave);
  }
}

// Gerenciamento administrativo dos produtos
export async function gerenciarProdutos(request, env) {
  const url = new URL(request.url);
  const rota = "/api/admin/produtos";
  const metodo = request.method;

  try {
    // READ - Consultar produtos
    if (url.pathname === rota && metodo === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM produtos ORDER BY id DESC",
      ).all();

      return responder(results);
    }

    const item = url.pathname.match(/^\/api\/admin\/produtos\/([1-9]\d*)$/);

    // CREATE - Cadastrar produto
    if (url.pathname === rota && metodo === "POST") {
      const produto = await request.json().catch(() => null);

      if (!produtoValido(produto)) {
        return responder(
          {
            erro: "Dados do produto invalidos",
          },
          400,
        );
      }

      const { titulo, imagem, link, status } = produto;

      const resultado = await env.DB.prepare(
        `INSERT INTO produtos
                (titulo, imagem, link, status)
                VALUES (?, ?, ?, ?)`,
      )
        .bind(titulo.trim(), imagem, link, status)
        .run();

      return responder(
        {
          mensagem: "Produto cadastrado",
          id: resultado.meta.last_row_id,
        },
        201,
      );
    }

    // UPDATE - Atualizar produto
    if (item && metodo === "PUT") {
      const produto = await request.json().catch(() => null);

      if (!produtoValido(produto)) {
        return responder(
          {
            erro: "Dados do produto invalidos",
          },
          400,
        );
      }

      const id = Number(item[1]);

      // Consultar fotografia atual
      const atual = await env.DB.prepare(
        "SELECT imagem FROM produtos WHERE id = ?",
      )
        .bind(id)
        .first();

      if (!atual) {
        return responder(
          {
            erro: "Produto nao encontrado",
          },
          404,
        );
      }

      const { titulo, imagem, link, status } = produto;

      // Atualizar registro no D1
      const resultado = await env.DB.prepare(
        `UPDATE produtos
                SET titulo = ?,
                    imagem = ?,
                    link = ?,
                    status = ?,
                    atualizado_em = CURRENT_TIMESTAMP
                WHERE id = ?`,
      )
        .bind(titulo.trim(), imagem, link, status, id)
        .run();

      if (!resultado.meta.changes) {
        return responder(
          {
            erro: "Produto nao atualizado",
          },
          404,
        );
      }

      // Limpar fotografia antiga, se não estiver em uso
      if (atual.imagem !== imagem) {
        try {
          await removerImagemSeSemUso(env, atual.imagem);
        } catch (error) {
          console.error("Falha na limpeza da imagem antiga:", error);
        }
      }

      return responder({
        mensagem: "Produto atualizado",
      });
    }

    // DELETE - Excluir produto
    if (item && metodo === "DELETE") {
      // Localizar fotografia do produto
      const produto = await env.DB.prepare(
        "SELECT imagem FROM produtos WHERE id = ?",
      )
        .bind(Number(item[1]))
        .first();

      if (!produto) {
        return responder(
          {
            erro: "Produto nao encontrado",
          },
          404,
        );
      }

      // Excluir registro do D1
      const resultado = await env.DB.prepare(
        "DELETE FROM produtos WHERE id = ?",
      )
        .bind(Number(item[1]))
        .run();

      if (!resultado.meta.changes) {
        return responder(
          {
            erro: "Produto nao encontrado",
          },
          404,
        );
      }

      // Verificar e limpar fotografia no KV
      try {
        await removerImagemSeSemUso(env, produto.imagem);
      } catch (error) {
        console.error("Falha na limpeza da imagem:", error);
      }

      return responder({
        mensagem: "Produto excluido e imagem verificada",
      });
    }

    // Rota não encontrada
    return responder(
      {
        erro: "Rota nao encontrada",
      },
      404,
    );
  } catch (error) {
    console.error(error);

    return responder(
      {
        erro: "Falha na operacao",
      },
      500,
    );
  }
}
