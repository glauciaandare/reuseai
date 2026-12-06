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

        return env.ASSETS.fetch(request);
    }
};