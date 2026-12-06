function responder(dados, status = 200) {
    return Response.json(dados, {
        status,
        headers: {
            "Cache-Control": "no-store"
        }
    });
}

function produtoValido(produto) {
    if (!produto || typeof produto !== "object") {
        return false;
    }

    const { titulo, imagem, link, status } = produto;

    if (typeof titulo !== "string" ||
        !titulo.trim() || titulo.length > 250) {
        return false;
    }

    if (typeof imagem !== "string" ||
        !/^(assets\/|\/imagens\/)[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(imagem)) {
        return false;
    }

    if (!["disponivel", "vendido", "inativo"].includes(status)) {
        return false;
    }

    try {
        const url = new URL(link);

        return url.protocol === "https:" &&
            (url.hostname === "mercadolivre.com.br" ||
            url.hostname.endsWith(".mercadolivre.com.br") ||
            url.hostname === "meli.la");

    } catch {
        return false;
    }
}

export async function gerenciarProdutos(request, env) {
    const url = new URL(request.url);
    const rota = "/api/admin/produtos";
    const metodo = request.method;

    try {

        // READ - Consultar todos os produtos
        if (url.pathname === rota && metodo === "GET") {
            const { results } = await env.DB.prepare(
                "SELECT * FROM produtos ORDER BY id DESC"
            ).all();

            return responder(results);
        }

        const item = url.pathname.match(
            /^\/api\/admin\/produtos\/([1-9]\d*)$/
        );

        // CREATE e UPDATE
        if ((url.pathname === rota && metodo === "POST") ||
            (item && metodo === "PUT")) {

            const produto = await request.json().catch(() => null);

            if (!produtoValido(produto)) {
                return responder({
                    erro: "Dados do produto invalidos"
                }, 400);
            }

            const { titulo, imagem, link, status } = produto;

            // CREATE - Cadastrar
            if (metodo === "POST") {
                const resultado = await env.DB.prepare(
                    `INSERT INTO produtos
                     (titulo, imagem, link, status)
                     VALUES (?, ?, ?, ?)`
                ).bind(titulo.trim(), imagem, link, status).run();

                return responder({
                    mensagem: "Produto cadastrado",
                    id: resultado.meta.last_row_id
                }, 201);
            }

            // UPDATE - Atualizar
            const resultado = await env.DB.prepare(
                `UPDATE produtos
                 SET titulo = ?, imagem = ?, link = ?,
                     status = ?, atualizado_em = CURRENT_TIMESTAMP
                 WHERE id = ?`
            ).bind(
                titulo.trim(), imagem, link, status, Number(item[1])
            ).run();

            if (!resultado.meta.changes) {
                return responder({
                    erro: "Produto nao encontrado"
                }, 404);
            }

            return responder({
                mensagem: "Produto atualizado"
            });
        }

        // DELETE - Excluir
        if (item && metodo === "DELETE") {

            const resultado = await env.DB.prepare(
                "DELETE FROM produtos WHERE id = ?"
            ).bind(Number(item[1])).run();

            if (!resultado.meta.changes) {
                return responder({
                    erro: "Produto nao encontrado"
                }, 404);
            }

            return responder({
                mensagem: "Produto excluido"
            });
        }

        return responder({
            erro: "Rota nao encontrada"
        }, 404);

    } catch (error) {
        console.error(error);

        return responder({
            erro: "Falha na operacao"
        }, 500);
    }
}