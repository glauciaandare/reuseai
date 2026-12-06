const catalogo = document.querySelector('#catalogo');

function linkValido(link) {
    try {
        const url = new URL(link);

        return url.protocol === 'https:' &&
            (url.hostname === 'mercadolivre.com.br' ||
            url.hostname.endsWith('.mercadolivre.com.br') ||
            url.hostname === 'meli.la');

    } catch {
        return false;
    }
}

async function carregarProdutos() {
    catalogo.textContent = 'Carregando produtos...';

    try {
        const resposta = await fetch('/api/produtos');

        if (!resposta.ok) {
            throw new Error('Falha na consulta');
        }

        const produtos = await resposta.json();

        catalogo.replaceChildren();

        if (!produtos.length) {
            catalogo.textContent = 'Novos produtos em breve.';
            return;
        }

        for (const produto of produtos) {
            const card = document.createElement('article');
            card.className = 'product';

            const img = document.createElement('img');
            img.src = produto.imagem;
            img.alt = produto.titulo;
            img.loading = 'lazy';

            img.addEventListener('error', () => {
                img.src = 'assets/exemplo.svg';
            }, { once: true });

            const details = document.createElement('div');
            details.className = 'details';

            const titulo = document.createElement('h3');
            titulo.textContent = produto.titulo;

            details.append(titulo);

            if (linkValido(produto.link)) {
                const link = document.createElement('a');

                link.className = 'buy';
                link.href = produto.link;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = 'Comprar no Mercado Livre ↗';

                link.setAttribute(
                    'aria-label',
                    'Comprar ' + produto.titulo +
                    ' no Mercado Livre (nova aba)'
                );

                details.append(link);
            } else {
                const aviso = document.createElement('span');
                aviso.textContent = 'Anúncio indisponível';
                details.append(aviso);
            }

            card.append(img, details);
            catalogo.append(card);
        }

    } catch (error) {
        console.error(error);
        catalogo.textContent =
            'Não foi possível carregar os produtos. Tente novamente.';
    }
}

carregarProdutos();