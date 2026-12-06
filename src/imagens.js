const LIMITE = 5 * 1024 * 1024;

function responder(dados, status = 200) {
    return Response.json(dados, {
        status,
        headers: {
            "Cache-Control": "no-store"
        }
    });
}

function identificarFormato(bytes) {
    // JPEG
    if (bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255) {
        return "jpg";
    }

    // PNG
    if ([137, 80, 78, 71, 13, 10, 26, 10]
        .every((valor, i) => bytes[i] === valor)) {
        return "png";
    }

    // WebP
    const texto = new TextDecoder();

    if (texto.decode(bytes.slice(0, 4)) === "RIFF" &&
        texto.decode(bytes.slice(8, 12)) === "WEBP") {
        return "webp";
    }

    return null;
}

export async function enviarImagem(request, env) {
    try {
        if (!request.body) {
            return responder({
                erro: "Nenhuma imagem enviada"
            }, 400);
        }

        const leitor = request.body.getReader();
        const partes = [];
        let tamanho = 0;

        while (true) {
            const { done, value } = await leitor.read();

            if (done) break;

            tamanho += value.byteLength;

            if (tamanho > LIMITE) {
                await leitor.cancel();

                return responder({
                    erro: "Imagem excede o limite de 5 MB"
                }, 413);
            }

            partes.push(value);
        }

        const bytes = new Uint8Array(tamanho);
        let posicao = 0;

        for (const parte of partes) {
            bytes.set(parte, posicao);
            posicao += parte.byteLength;
        }

        const extensao = identificarFormato(bytes);

        if (!extensao) {
            return responder({
                erro: "Formato de imagem invalido"
            }, 415);
        }

        const chave = crypto.randomUUID() + "." + extensao;

        await env.IMAGENS.put(chave, bytes.buffer);

        return responder({
            mensagem: "Imagem cadastrada",
            imagem: "/imagens/" + chave
        }, 201);

    } catch (error) {
        console.error(error);

        return responder({
            erro: "Falha ao armazenar imagem"
        }, 500);
    }
}