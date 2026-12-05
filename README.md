# ReUseAI V3 — vitrine independente

Site responsivo no estilo Linktree. HTML, CSS e JavaScript sem instalação, dependências, banco de dados ou servidor próprio.

## Testar
Abra `index.html` no navegador ou utilize a extensão Live Server no VS Code. O catálogo começa vazio, sem anúncios fictícios.

## Cadastrar produtos
1. Coloque a foto do produto em `assets/`, por exemplo `notebook.jpg`.
2. Abra `produtos.js` e adicione um objeto à lista `produtos`, seguindo o exemplo comentado. Use o título real, o caminho da foto e o link HTTPS completo do anúncio do Mercado Livre.
3. Salve e recarregue a página. Para remover um produto vendido, retire seu objeto da lista.

## Publicar com GitHub e Cloudflare Pages
1. Crie um repositório `reuseai` no GitHub e envie o conteúdo desta pasta (o `index.html` deve ficar na raiz).
2. Crie um projeto Pages no Cloudflare e conecte o repositório. Selecione a branch principal, sem framework, sem comando de build e com diretório de saída `.` (raiz).
3. Use o endereço gratuito atribuído pelo Cloudflare Pages. `reuseai.pages.dev` depende da disponibilidade do nome.
4. Alterações enviadas à branch de produção acionam novas publicações automáticas quando a integração estiver configurada.

## Identidade visual
- `assets/logo.webp`: logo fornecido, com recorte das margens para o cabeçalho.
- `assets/logo-original.webp`: versão completa do logo.
- `assets/favicon.png`: símbolo do logo para a aba do navegador.
- Depois de conhecer a URL pública, adicione `og:image` e `og:url` absolutos ao HTML para melhorar a prévia de compartilhamento (as plataformas podem manter cache).

Não há checkout, cobrança ou estoque próprio. Os links de compra abrem o Mercado Livre em outra aba. Nenhuma conta ou domínio foi criado por este projeto.
