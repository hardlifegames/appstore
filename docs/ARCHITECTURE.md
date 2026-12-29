# Arquitetura da Hardlife Store

## Objetivo
Cadastrar produtos e publicar versões sem editar o código do site. A loja suporta Android, Windows e Web, além de jogos, livros e sistemas.

## Componentes
- **Frontend público:** GitHub Pages; lê o catálogo e apresenta produtos, versões e downloads por plataforma.
- **Catálogo atual:** `store-data.json`, com `schemaVersion: 2`.
- **Administração planejada:** painel privado com autenticação para criar, editar, publicar, arquivar e gerenciar versões.
- **Banco de dados planejado:** Supabase (Postgres + Auth + Storage). O site público consultará apenas conteúdo publicado; credenciais privilegiadas nunca serão incluídas no JavaScript público.
- **Arquivos:** releases versionados em armazenamento de objetos ou GitHub Releases. Cada versão registra plataforma, formato, URL, tamanho, data e checksum SHA-256.

## Modelo
Cada produto mantém metadados comuns e uma lista `platforms`. Cada plataforma tem `id`, `label`, `format`, `status` (`planned` ou `available`), `version`, `updatedAt`, `downloadUrl`, `size` e `changelog`.

Um download só aparece ativo quando o status é `available` e existe URL HTTPS válida. Links de exemplo nunca devem ser publicados.

## Fluxo de publicação
1. Administrador autentica no painel.
2. Cadastra produto ou seleciona um existente.
3. Adiciona uma versão Android, Windows ou Web.
4. Envia o arquivo ou informa a URL oficial.
5. Sistema registra metadados, histórico e checksum.
6. Administrador publica; somente conteúdo publicado aparece na loja.

## Segurança
- Políticas RLS no Supabase: leitura pública apenas de produtos/releases publicados; escrita apenas para administradores.
- Nunca expor a service-role key no site.
- Validar formato, tamanho e URL antes de publicar.
- Manter histórico; despublicar sem apagar versões anteriores.
- Atualização automática dentro de apps mobile/desktop exige também um mecanismo de atualização implementado no próprio aplicativo.

## Etapas
1. **Fundação multi-plataforma:** catálogo e interface pública por plataforma.
2. Integrar Supabase (Auth, Postgres e Storage).
3. Criar painel administrativo protegido.
4. Implementar histórico, upload, validações e publicação.
5. Implementar atualizadores internos nos aplicativos que precisarem de atualização automática.
