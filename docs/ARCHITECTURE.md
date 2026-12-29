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

Um download só aparece ativo quando o status é `available` e existe URL HTTPS válida. Não publique links de exemplo. O workflow de validação bloqueia status incompatível e URLs inválidas.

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