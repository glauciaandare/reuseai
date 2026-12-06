export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        // Verificação do backend
        if (url.pathname === "/api/health") {
            return Response.json({
                status: "online",
                sistema: "ReUseAI",
                versao: "4.0"
            });
        }

        // Consulta dos produtos
        if (url.pathname === "/api/produtos"
            && request.method === "GET") {

            try {
                const { results } = await env.DB
                    .prepare(
                        `SELECT id, titulo, imagem, link
                         FROM produtos
                         WHERE status = 'disponivel'
                         ORDER BY id DESC`
                    )
                    .all();

                return Response.json(results);

            } catch (error) {
                console.error(error);

                return Response.json({
                    erro: "Falha ao consultar produtos"
                }, { status: 500 });
            }
        }

        // Consulta das imagens no Workers KV
        if (url.pathname.startsWith("/imagens/")
            && request.method === "GET") {

            const chave = url.pathname.slice(9);

            const tipos = {
                jpg: "image/jpeg",
                jpeg: "image/jpeg",
                png: "image/png",
                webp: "image/webp"
            };

            const extensao = chave.split(".").pop().toLowerCase();

            if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(chave)) {
                return new Response("Nome de imagem invalido", {
                    status: 400
                });
            }

            try {
                const imagem = await env.IMAGENS.get(
                    chave,
                    "arrayBuffer"
                );

                if (imagem === null) {
                    return new Response("Imagem nao encontrada", {
                        status: 404
                    });
                }

                return new Response(imagem, {
                    headers: {
                        "Content-Type": tipos[extensao],
                        "Cache-Control": "public, max-age=3600",
                        "X-Content-Type-Options": "nosniff"
                    }
                });

            } catch (error) {
                console.error(error);

                return new Response("Erro ao consultar imagem", {
                    status: 500
                });
            }
        }

        // Arquivos estáticos do frontend
        return env.ASSETS.fetch(request);
    }
};