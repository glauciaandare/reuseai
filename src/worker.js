export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        if (url.pathname === "/api/health") {
            return Response.json({
                status: "online",
                sistema: "ReUseAI",
                versao: "4.0"
            });
        }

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

        return env.ASSETS.fetch(request);
    }
};