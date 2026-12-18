# Guel & Yas — Retrospectiva 2026

Site mobile-first em formato de **retrospectiva interativa** (6 Atos: Abertura & Origem, Wrapped 2026, Linha do Tempo com tela cheia, Nosso Cinema com carrossel de cartazes, Quiz do Casal com efeitos sonoros e Próximos Capítulos), com **trilha sonora contínua em crossfade** e **otimização automática de imagens**.

---

## Como rodar localmente

```bash
pnpm dev
```

Para gerar a versão otimizada de produção:

```bash
pnpm build
```

> As fotos originais em `content/photos/` são convertidas automaticamente para WebP leve em `public/media/photos/` toda vez que você roda `pnpm dev` ou `pnpm build` (ou `pnpm prepare-media`).

---

## Como editar facilmente (sem mexer em código)

Todo o conteúdo do site fica na pasta `content/`:

### 1. Adicionar ou remover uma foto na Linha do Tempo
1. Coloque (ou apague) a foto em `content/photos/` (`.png`, `.jpg`, `.jpeg` ou `.webp`).
2. Abra `content/timeline.json` e adicione (ou remova) um bloco na ordem desejada:

```json
{
  "id": "dez-natal",
  "photo": "2026-12-25-natal.jpg",
  "dateLabel": "25 de Dezembro",
  "monthTag": "Dezembro · 2026",
  "title": "Nosso Natal",
  "caption": "Fechando 2026 do melhor jeito.",
  "musicId": "outono",
  "theme": "light",
  "focalPoint": "center"
}
```

### 2. Colocar ou trocar músicas
1. As 15 faixas otimizadas e únicas (recortadas nos trechos principais em loop, ~45–48s) usadas por `content/music.json` ficam em `content/audio/`:
   - `01-ela-une-todas-as-coisas.mp3` — *Ela Une Todas as Coisas* (Jorge Vercillo)
   - `02-amante-amado.mp3` — *Amante Amado* (Jorge Ben Jor)
   - `03-cheiro-de-mar.mp3` — *Cheiro de Mar* (José Jr)
   - `04-eu-te-devoro.mp3` — *Eu Te Devoro* (Djavan)
   - `05-ainda-bem.mp3` — *Ainda Bem* (Marisa Monte)
   - `07-another-day-in-paradise.mp3` — *Another Day in Paradise* (Phil Collins)
   - `08-voce.mp3` — *Você* (Tim Maia)
   - `09-e-voce.mp3` — *É Você* (Tribalistas)
   - `10-burguesinha.mp3` — *Burguesinha* (Seu Jorge)
   - `12-me-namora.mp3` — *Me Namora* (Edu Ribeiro)
   - `13-um-amor-puro.mp3` — *Um Amor Puro (Ao Vivo)* (Djavan)
   - `14-alianca.mp3` — *Aliança* (Tribalistas)
   - `15-the-end-of-the-world.mp3` — *The End of the World* (SIENNA SPIRO)
   - `16-sirens.mp3` — *Sirens* (Ludwig Göransson)
   - `17-off-the-wall.mp3` — *Off the Wall* (Michael Jackson)
2. Para recortar trechos, remover silêncio inicial e normalizar o volume entre todas as faixas automaticamente (com `ffmpeg`), coloque os áudios originais em `content/audio-raw/` (com o prefixo `01-`..`17-`), ajuste `clipStart`/`clipDuration` em `content/music.json` se quiser e rode:

```bash
pnpm prepare-audio
```

> Enquanto o arquivo `.mp3` correspondente não estiver em `content/audio/`, o site toca automaticamente uma trilha ambiente suave via Web Audio API para que a experiência já funcione com som.

### 3. Adicionar ou remover perguntas do Quiz
Abra `content/quiz.json` e edite, adicione ou apague um item da lista:
- `"placement": "inline-origin"` aparece logo no Ato I (com opção de foto P&B que ganha cor ao responder).
- `"placement": "quiz"` entra no baralho principal do Ato IV.
- `"correctIndex"` começa em `0` (`0` = primeira opção, `1` = segunda, etc.).

### 4. Extras opcionais
- **Filmes assistidos juntos (`content/cinema.json`):** adicione, remova ou ajuste sessões e pôsteres (salvos em `content/photos/`) na ordem desejada.
- **Fotos dos Próximos Capítulos (`content/future.json`):** quando tiver uma foto especial, coloque em `content/photos/` e troque `"photo": null` pelo nome do arquivo — ela aparecerá com efeito de desfoque poético.
- **Telinha de senha com a data (`content/config.json`):** mude `"passcode": { "enabled": true, "code": "1804", ... }` se quiser que só quem sabe a data consiga abrir.

---

## Publicar no GitHub Pages (permanente e gratuito)
1. Crie um repositório no GitHub (branch `main`) e envie o código (`git init && git add . && git commit -m "Retrospectiva 2026" && git push -u origin main`).
2. No repositório no GitHub, vá em **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**.
3. O workflow `.github/workflows/deploy.yml` já está pronto: a cada push na `main` ele faz o `pnpm build` e publica o site no ar.
- O `.gitignore` já protege seus arquivos privados (`+55 81 8592-7422.zip`, `analise-whatsapp.md`, `todo/`, `content/audio-raw/`, `.md` e as pastas originais) para que não sejam enviados ao repositório.

---

## Compartilhar link rápido (Cloudflare Tunnel / ngrok)

Para abrir um link público temporário direto para testar no celular:

```bash
pnpm tunnel
```

- **Fallback automático:** tenta Cloudflare Tunnel (`trycloudflare.com`) por padrão e, se houver limite de requisições (HTTP 429) ou erro ao iniciar, faz fallback automático para o `ngrok`.
- **Escolher provedor manualmente:** `pnpm tunnel -- --ngrok` ou `pnpm tunnel -- --cloudflared` (ou `TUNNEL_PROVIDER=ngrok`).
- **Modo desenvolvimento (recarrega ao editar):** `pnpm tunnel:dev`
- **Encerrar:** `pnpm tunnel:stop` (ou `Ctrl+C`)
- **Idempotente:** se você rodar `pnpm tunnel` em outro terminal, ele encerra automaticamente a instância anterior antes de subir a nova, sem conflito de porta.

