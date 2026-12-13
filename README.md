# Thiago Games Traduções — Portal Retro & ROM Hacking PT-BR

Portal oficial desenvolvido com visual **Retro Gamer / Cyberpunk Neon** para centralizar projetos de tradução de games hospedados no GitHub, com páginas individuais sincronizadas em tempo real, player de vídeos do YouTube e **Painel ADM** exclusivo do proprietário.

> **ADM Grupo WhatsApp:** Grupo Retrogamer POA

## Recursos Principais

- **Catálogo de Traduções PT-BR**: Busca por nome/console/tags, filtros por plataforma e barra de progresso neon.
- **Página Dedicada por Repositório (`#/projeto/:id`)**: Sincroniza automaticamente com a API do GitHub exibindo **README.md**, **Releases & Downloads de patches**, **Stars/Forks**, **Licença** e **Últimos Commits**.
- **Player YouTube Integrado**: Cada projeto aceita uma URL do YouTube configurada pelo Painel ADM para demonstrar a tradução rodando.
- **Carrossel de Novidades Gerenciável**: Adicione, reordene e altere imagens por URL e links de destino diretamente pelo Painel ADM.
- **Painel ADM Seguro (`#/admin`)**: Autenticação via GitHub Personal Access Token (PAT) que valida permissão real de escrita (`push/admin`) no repositório antes de liberar o acesso. Ao clicar em **"Salvar e Publicar no GitHub"**, o painel faz commit em `public/data/portal-config.json` e o **GitHub Actions** republica o site automaticamente.

---

## Como Rodar Localmente

```bash
npm install
npm run dev
```

Para gerar o build de produção:

```bash
npm run build
```

---

## Como Publicar no GitHub Pages (`thiagocarvalhodemello.github.io/traducoesgamesbr`)

1. Crie o repositório `traducoesgamesbr` no seu GitHub e envie os arquivos deste projeto para a branch `main`.
2. No GitHub, acesse **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. O workflow em `.github/workflows/deploy.yml` fará o build e publicará o site automaticamente em `https://thiagocarvalhodemello.github.io/traducoesgamesbr/`.

---

## Como Liberar seu Acesso no Painel ADM (`#/admin`)

1. No GitHub, acesse **Settings → Developer settings → Personal access tokens → Fine-grained tokens**.
2. Clique em **Generate new token**.
3. Em **Repository access**, escolha **Only select repositories** e selecione `traducoesgamesbr`.
4. Em **Repository permissions → Contents**, selecione **Read and write**.
5. Gere o token, acesse `#/admin` no seu portal e faça login informando seu usuário do GitHub, o repositório `traducoesgamesbr` e o token.

---

## Como Ativar a Fila de Pedidos Online & Privacidade (Supabase — Grátis)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com) e execute o script [`supabase/schema.sql`](supabase/schema.sql) no **SQL Editor** (ele cria a tabela privada com RLS, a view pública sem WhatsApp/e-mail, a proteção anti-spam e o bucket privado de comprovantes).
2. No Supabase, vá em **Authentication → Users → Add user** e crie seu usuário ADM (e-mail e senha).
3. No **Painel ADM → Pix & Banco**, preencha sua **Chave Pix**, **Supabase Project URL** e **Supabase Anon Public Key** e clique em **Salvar e Publicar no GitHub**.
