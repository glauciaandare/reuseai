// Variáveis de controle
let token = "";
let imagemAtual = "";
let previewLocal = "";
let ocupado = false;

const $ = id => document.getElementById(id);

// Mensagens do sistema
function mensagem(texto, erro = false) {
    $("mensagem").textContent = texto;
    $("mensagem").className = erro ? "erro" : "sucesso";
}

// Comunicação com o backend
async function api(rota, opcoes = {}) {
    const resposta = await fetch("/api/admin" + rota, {
        ...opcoes,
        cache: "no-store",
        headers: {
            ...opcoes.headers,
            Authorization: "Bearer " + token
        }
    });

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
        const erro = new Error(
            dados.erro || "Falha na operação"
        );

        erro.status = resposta.status;
        throw erro;
    }

    return dados;
}

// Controle das operações
async function executar(tarefa) {
    if (ocupado) return;

    ocupado = true;

    document.querySelectorAll("button").forEach(
        botao => botao.disabled = true
    );

    try {
        await tarefa();
    } catch (erro) {
        if (erro.status === 401) {
            encerrarAcesso();
        }

        mensagem(erro.message, true);
    } finally {
        ocupado = false;

        document.querySelectorAll("button").forEach(
            botao => botao.disabled = false
        );
    }
}

// LOGIN
$("form-login").addEventListener("submit", evento => {
    evento.preventDefault();

    executar(async () => {
        token = $("token").value;

        try {
            await api("/auth");
            await carregarProdutos();

            $("token").value = "";
            $("login").hidden = true;
            $("painel").hidden = false;

            mensagem("Acesso autorizado.");
        } catch (erro) {
            token = "";
            $("token").value = "";
            throw erro;
        }
    });
});

// LOGOUT
function encerrarAcesso() {
    token = "";
    $("token").value = "";
    $("lista-produtos").replaceChildren();
    $("painel").hidden = true;
    $("login").hidden = false;

    fecharEditor();
    $("token").focus();
}

$("sair").addEventListener("click", () => {
    encerrarAcesso();
    mensagem("Você saiu do painel.");
});

// Caminho seguro das imagens
function caminhoImagem(caminho) {
    return /^(assets\/|\/imagens\/)[\w.-]+\.(jpg|jpeg|png|webp)$/i
        .test(caminho)
        ? caminho
        : "assets/exemplo.svg";
}

// Criar botões dos produtos
function criarBotao(texto, acao, classe = "") {
    const botao = document.createElement("button");

    botao.type = "button";
    botao.textContent = texto;
    botao.className = classe;

    botao.addEventListener("click", acao);

    return botao;
}

// READ - Consultar produtos
async function carregarProdutos() {
    const produtos = await api("/produtos");
    const lista = $("lista-produtos");

    lista.replaceChildren();

    const statusTexto = {
        disponivel: "Disponível",
        vendido: "Vendido",
        inativo: "Inativo"
    };

    if (!produtos.length) {
        lista.textContent = "Nenhum produto cadastrado.";
        return;
    }

    for (const produto of produtos) {
        const card = document.createElement("article");
        card.className = "produto-card";

        const foto = document.createElement("img");
        foto.src = caminhoImagem(produto.imagem);
        foto.alt = produto.titulo;
        foto.loading = "lazy";

        const titulo = document.createElement("h3");
        titulo.textContent = produto.titulo;

        const status = document.createElement("p");
        status.textContent =
            "Status: " + statusTexto[produto.status];

        const acoes = document.createElement("div");
        acoes.className = "acoes";

        acoes.append(
            criarBotao("Editar", () => {
                abrirEditor(produto);
            })
        );

        if (produto.status !== "vendido") {
            acoes.append(
                criarBotao("Marcar como vendido", () => {
                    marcarVendido(produto);
                }, "secundario")
            );
        }

        acoes.append(
            criarBotao("Excluir", () => {
                excluirProduto(produto);
            }, "excluir")
        );

        card.append(foto, titulo, status, acoes);
        lista.append(card);
    }
}

// Prévia da fotografia
function mostrarPreview(caminho) {
    if (previewLocal) {
        URL.revokeObjectURL(previewLocal);
        previewLocal = "";
    }

    $("preview").hidden = !caminho;

    if (caminho) {
        $("preview").src = caminho;
    } else {
        $("preview").removeAttribute("src");
    }
}

// Abrir formulário de cadastro ou edição
function abrirEditor(produto = null) {
    $("form-produto").reset();

    $("produto-id").value = produto?.id || "";
    $("titulo").value = produto?.titulo || "";
    $("link").value = produto?.link || "";
    $("status").value = produto?.status || "disponivel";

    imagemAtual = produto?.imagem || "";

    $("titulo-editor").textContent = produto
        ? "Editar produto"
        : "Cadastrar produto";

    mostrarPreview(
        imagemAtual ? caminhoImagem(imagemAtual) : ""
    );

    $("editor").hidden = false;
    $("titulo").focus();
}

// Fechar formulário
function fecharEditor() {
    $("form-produto").reset();
    $("produto-id").value = "";
    $("editor").hidden = true;
    imagemAtual = "";

    mostrarPreview("");
}

$("novo-produto").addEventListener("click", () => {
    abrirEditor();
});

$("cancelar").addEventListener("click", () => {
    fecharEditor();
    $("novo-produto").focus();
});

// Selecionar fotografia
$("foto").addEventListener("change", () => {
    const arquivo = $("foto").files[0];

    if (!arquivo || arquivo.size > 5 * 1024 * 1024) {
        if (arquivo) {
            mensagem("A imagem deve ter até 5 MB.", true);
            $("foto").value = "";
        }

        mostrarPreview(
            imagemAtual ? caminhoImagem(imagemAtual) : ""
        );

        return;
    }

    mostrarPreview("");
    previewLocal = URL.createObjectURL(arquivo);

    $("preview").src = previewLocal;
    $("preview").hidden = false;
});

// Upload da fotografia
async function enviarImagem(arquivo) {
    const resultado = await api("/imagens", {
        method: "POST",
        headers: {
            "Content-Type": arquivo.type ||
                "application/octet-stream"
        },
        body: arquivo
    });

    return resultado.imagem;
}

// CREATE e UPDATE
$("form-produto").addEventListener("submit", evento => {
    evento.preventDefault();

    executar(async () => {
        const id = $("produto-id").value;
        const arquivo = $("foto").files[0];

        const produto = {
            titulo: $("titulo").value.trim(),
            link: $("link").value.trim(),
            status: $("status").value
        };

        if (arquivo) {
            mensagem("Enviando fotografia...");

            imagemAtual = await enviarImagem(arquivo);
            $("foto").value = "";
        }

        if (!imagemAtual) {
            mensagem("Selecione uma fotografia.", true);
            return;
        }

        produto.imagem = imagemAtual;

        mensagem("Salvando produto...");

        await api(id ? "/produtos/" + id : "/produtos", {
            method: id ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(produto)
        });

        fecharEditor();
        mensagem("Produto salvo com sucesso.");

        await carregarProdutos();
    });
});

// Marcar produto como vendido
function marcarVendido(produto) {
    if (!confirm("Marcar este produto como vendido?")) {
        return;
    }

    executar(async () => {
        await api("/produtos/" + produto.id, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                ...produto,
                status: "vendido"
            })
        });

        await carregarProdutos();
        mensagem("Produto marcado como vendido.");
    });
}

// DELETE - Excluir produto
function excluirProduto(produto) {
    if (!confirm("Excluir definitivamente: " + produto.titulo + "?")) {
        return;
    }

    executar(async () => {
        await api("/produtos/" + produto.id, {
            method: "DELETE"
        });

        await carregarProdutos();
        mensagem("Produto excluído com sucesso.");
    });
}