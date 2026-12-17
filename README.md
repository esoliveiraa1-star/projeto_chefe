# Planner Inteligente (versão local)

Registre demandas por voz ou texto. O app separa título, categoria, prioridade e prazo, e guarda tudo **no próprio celular**. Não há servidor, login nem chave de API.

## O que mudou em relação ao MVP anterior
| Antes (Next.js) | Agora |
|---|---|
| Supabase (conta, banco na nuvem) | `localStorage` do navegador |
| OpenAI interpretava a frase | `parser.js` interpreta no aparelho (regras em português) |
| Vercel + variáveis de ambiente | GitHub Pages, arquivos estáticos |
| Salva direto | Tela de revisão antes de salvar (o interpretador local pode errar) |

## Publicar pelo GitHub (pelo celular)
1. No app do GitHub ou em github.com, crie um repositório e envie estes arquivos na raiz (o `index.html` deve ficar na raiz).
2. Vá em **Settings → Pages → Build and deployment**.
3. Em **Source**, escolha **Deploy from a branch**; branch **main**, pasta **/ (root)**; toque em **Save**.
4. Em cerca de 1 minuto o endereço aparece no topo da página: `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.
5. Abra no Chrome do celular → menu ⋮ → **Instalar app** (ou **Adicionar à tela inicial**). No iPhone: Safari → Compartilhar → **Adicionar à Tela de Início**.

Observação: no plano gratuito, GitHub Pages exige repositório **público**. O código é público, mas os **dados não**: ficam só no seu aparelho.

## Como usar
- Digite ou toque em **Falar demanda**, depois **Revisar e adicionar**, confira os campos e toque em **Salvar**.
- Toque no título de uma demanda para editar ou excluir.
- Exemplos entendidos: “amanhã”, “sexta-feira”, “dia 22”, “15/01”, “dia 5 de janeiro”, “em 3 dias”, “fim do mês”, “urgente”, “quando puder”.

## Seus dados e backup
- Os dados ficam em `localStorage`, por aparelho e por navegador. Limpar dados do site ou trocar de celular apaga tudo.
- Use **Salvar backup** de vez em quando (gera um `.json`) e **Restaurar backup** para recuperar.
- O ícone instalado e o navegador normal compartilham os mesmos dados apenas se usarem o mesmo navegador e endereço.

## Limites conhecidos
- O reconhecimento de voz é do navegador (Chrome/Android funciona; costuma precisar de internet e o áudio é processado pelo Google). O microfone do teclado do celular funciona sem esse limite.
- O interpretador usa regras e palavras-chave: frases incomuns podem cair em “Outros” ou ficar sem prazo. Por isso existe a revisão.
- Sem sincronização entre aparelhos.
- Não registre dados pessoais ou assistenciais de pacientes. Mesmo locais, ficam sem criptografia no aparelho.

## Testar no computador
```
python3 -m http.server 8000
```
Abra `http://localhost:8000`.
