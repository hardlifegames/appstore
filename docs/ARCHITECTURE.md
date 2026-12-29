# Arquitetura da Hardlife Store

## Objetivo
Cadastrar produtos e publicar versões sem editar o código do site. A loja suporta Android, Windows e Web, além de jogos, livros e sistemas. O GitHub é a fonte central de dados e distribuição.

## Componentes
- **Frontend público:** GitHub Pages; lê o catálogo `store-data.json` e apresenta produtos, versões e downloads por plataforma.
- **Catálogo:** `store-data.json`, schemaVersion 2. Este arquivo é a fonte de verdade dos metadados públicos.
- **Painel administrativo:** `admin/index.html`. Interface estática que autentica chamadas à API do GitHub com um Fine-grained Personal Access Token informado pelo administrador na sessão.
- **Validação contínua:** `.github/workflows/validate-catalog.yml` verifica JSON, IDs, plataformas, status e URLs HTTPS em alterações no catálogo.
- **Arquivos de distribuição:** GitHub Releases. Os assets (APK, EXE, MSI etc.) são enviados na página Releases e seus links são registrados no catálogo.

## Administração e segurança
1. Abra o painel administrativo publicado em `/admin/` (ou `admin/index.html`).
2. Crie um Fine-grained Personal Access Token limitado ao repositório `hardlifegames/appstore`, com permissão **Contents: Read and write**.
3. Informe o token no painel. Ele permanece somente na memória da aba e não é gravado em localStorage, cookies, arquivos ou no repositório.
4. Edite ou cadastre produtos e plataformas; ao publicar, o painel atualiza `store-data.json` diretamente na branch `main`.
5. Envie os binários em GitHub Releases e cole no painel a URL HTTPS do asset correspondente.

O painel é uma página estática e seu endereço não é uma barreira de autenticação. A autorização efetiva é feita pelo GitHub: sem um token válido com permissões adequadas, não é possível gravar no repositório. Use um token Fine-grained, restrito a este único repositório e à permissão Contents; revogue-o no GitHub quando não precisar mais dele. Não cole tokens em computadores compartilhados. O painel não envia o token a serviços de terceiros.

## Modelo de dados
Cada produto mantém metadados comuns e uma lista `platforms`. Cada plataforma tem `id`, `label`, `format`, `status` (`planned` ou `available`), `version`, `updatedAt`, `downloadUrl`, `size` e `changelog`.

Um download só aparece ativo quando o status é `available` e existe URL HTTPS válida. Não publique links de exemplo. O painel valida os dados antes do envio e o workflow sinaliza erros após o envio.

## Publicação e hospedagem
- O painel grava os metadados no GitHub; não é necessário alterar o código do site para cadastrar novos produtos.
- O workflow valida o catálogo a cada alteração em `store-data.json`.
- Para publicar o site, configure GitHub Pages em **Settings → Pages → Deploy from a branch → main → /(root)**. A atualização do Pages depende dessa configuração.
- Para cada nova versão, publique um GitHub Release com os arquivos e atualize a plataforma no painel com versão, status e URL do asset.

## Limites importantes
- GitHub Pages é hospedagem estática, não um backend privado. Não coloque credenciais administrativas em JavaScript público.
- O painel gerencia metadados e URLs, mas nesta versão não faz upload binário para Releases.
- Publicar uma nova versão no catálogo não atualiza automaticamente um app já instalado. Android/Windows precisam implementar seu próprio mecanismo de verificação e instalação de atualizações.
- GitHub Releases e o catálogo fornecem distribuição e histórico, mas não substituem um banco relacional quando o produto exigir consultas complexas, permissões por usuário ou dados privados.

## Operação recomendada
1. Cadastre o produto no painel.
2. Faça upload do APK/EXE/MSI em GitHub Releases.
3. Registre versão e URL HTTPS do asset no painel e publique.
4. Confira o workflow **Validate store catalog** em Actions.
5. Confira a loja pública depois da atualização do GitHub Pages.

## Controles de publicação e sessão

- Abra o painel diretamente por HTTPS. O formulário fica desativado em frames. O painel só aceita o formato de token refinado. A leitura do catálogo público não comprova permissão de escrita. O GitHub confere a permissão a cada gravação.
- O painel limpa o campo ao conectar, descarta o token ao sair, ao deixar a página, em resposta 401 e depois de 15 minutos de inatividade. Isso encerra o uso local do token. A revogação é feita no GitHub. Salve seu trabalho antes de sair.
- A Content Security Policy de cada página limita scripts e estilos a arquivos locais. O painel restringe as conexões à API de conteúdo deste repositório e recusa redirecionamentos.
- O painel publica com o SHA lido e só substitui o estado local depois do sucesso. Em conflito, copie o rascunho antes de recarregar.
- O catálogo deve caber em 1.000.000 bytes. O painel, a loja e o CI usam catalog.js. IDs usam letras minúsculas, números, hífen ou sublinhado. Vídeos e downloads exigem HTTPS com nome de domínio, porta padrão e sem credenciais na URL. Verifique a origem e o arquivo de cada download antes de publicá-lo.
- Mídia de produtos deve estar em assets/products/<id>/ no próprio repositório, via caminho relativo ou URL raw da main. Cada arquivo tem limite de 8 MiB. O painel verifica o formato, decodifica e regrava PNG, JPEG e WebP como imagens estáticas de até 32 megapixels e 8192 pixels por lado. São permitidas 20 capturas por produto. Cada upload é público imediatamente e permanece no histórico mesmo se a edição for cancelada.
- O CI roda após cada envio à main e em pull requests. Ele confere o catálogo, os arquivos e as assinaturas de formato, executa testes locais e abre a loja e o painel em Chrome com API simulada. O Pages publica independentemente. Um erro no CI não desfaz o envio. A loja usa o catálogo básico quando a validação falha.

## Proteção da branch

O arquivo docs/main-ruleset.json é um modelo para importar em Settings → Rules → Rulesets → New ruleset → Import a ruleset. Confira main, Active, Restrict deletions e Block force pushes. Salve e confira se está ativo. O arquivo sozinho não ativa regras. Essa configuração permite as atualizações diretas do painel e dispensa exceções de administrador.

## Testes

Com Node.js 22 ou superior e Google Chrome no Linux, execute na raiz do repositório completo.

```sh
node --test .github/tests/catalog.test.js
node .github/tests/media.js
node .github/tests/browser.js
```

## Destaques do início

No painel, clique em **Organizar destaques**, escolha um produto, clique em **Adicionar** e use as setas para definir a ordem. **Retirar** tira o produto da vitrine e mantém o cadastro. Clique em **Publicar destaques** para gravar a seleção. Ao criar ou editar um produto, também é possível marcar **Destacar no início da loja** e publicar pelo editor.

O primeiro destaque abre a vitrine. O visitante escolhe outros pelos botões, pelas miniaturas, pelas setas do teclado ou deslizando no celular. A vitrine utiliza o banner, a primeira captura ou o ícone do produto. Na falta de imagens, exibe as iniciais. Sem destaques, a loja mostra uma apresentação geral.

O catálogo usa a marca Destaque em status e a posição opcional featuredOrder, um inteiro positivo. Produtos marcados sem posição aparecem depois dos ordenados, na sequência do catálogo. Organizar a vitrine preserva a ordem geral, os outros selos e os dados de versão dos produtos.
