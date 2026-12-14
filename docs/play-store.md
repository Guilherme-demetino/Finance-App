# Publicar o Finance na Play Store

Passo a passo do que falta para o app entrar na Play Store, com os textos prontos para colar.
Nada daqui muda o APK de hoje: a versão da loja sai do perfil `production` (veja "Como o código separa as duas versões").

## 1. Como o código separa as duas versões

| | APK de hoje | Play Store |
|---|---|---|
| Comando do build | `npx eas-cli build --platform android --profile preview` | `npm run build:loja` |
| Arquivo | `.apk` | `.aab` (o formato que a loja pede) |
| Pacote | `com.guilhermedemetino.myapp` | `com.guilhermedemetino.finance` |
| Atualização por APK (tela "Atualizações") | aparece | não aparece (a loja proíbe o app se atualizar por fora dela) |
| Permissão de instalar pacotes | sim | removida e bloqueada |
| Atualização OTA | `npm run ota -- "o que mudou"` (canal `preview`) | `npm run ota:loja -- "o que mudou"` (canal `production`) |
| Número do build (versionCode) | — | sobe sozinho a cada build (guardado no EAS) |

Quem escolhe é a variável `APP_VARIANT=store`, que o perfil `production` do `eas.json` já liga; o `app.config.js` troca o pacote
e tira a permissão, e o app lê `extra.distribution` para esconder o cartão do APK.

**Atenção:** como o pacote é outro, o app da loja é um app separado do APK no celular. Para levar os dados: no APK, faça um
backup completo; no app da loja, use "Restaurar backup".

**OTA:** cada versão só recebe as atualizações do próprio canal. Depois que o app estiver na loja, toda mudança só de código
precisa ser publicada duas vezes: `npm run ota` (APK) e `npm run ota:loja` (loja). Mudança no ícone, permissões ou módulos
nativos exige um build novo de cada um.

## 2. Antes do primeiro build

1. **Conta de desenvolvedor**: https://play.google.com/console (taxa única de US$ 25). Conta pessoal criada depois de
   13/11/2023 precisa do teste fechado do passo 6 antes de publicar.
2. **Política de privacidade**: o texto está em [`docs/politica-de-privacidade.md`](politica-de-privacidade.md).
   - Troque `[SEU E-MAIL DE CONTATO]` por um e-mail de contato (ele também aparece na página da loja).
   - O repositório é público, então o link do arquivo no GitHub já serve:
     `https://github.com/Guilherme-demetino/Finance-App/blob/master/docs/politica-de-privacidade.md`
3. **Juntar o ícone novo**: a branch `icone-contorno` já está dentro desta; ela vai junto no merge.

## 3. Gerar o arquivo da loja

```powershell
cd C:\Finance-App
git checkout master; git pull
npm run check
npm run build:loja
```

- Na primeira vez o EAS pergunta sobre a chave de assinatura do pacote novo: deixe ele gerar uma.
  Depois baixe uma cópia como da outra vez (`npx eas-cli credentials --platform android`, perfil `production`) e guarde
  fora do projeto, nunca no GitHub nem no chat.
- Também pode perguntar de onde começar o número do build: aceite começar do 1.
- No fim, ele dá o link do `.aab`. Baixe no computador.

Na Play Console, ative o **Play App Signing** (o padrão): o Google guarda a chave final e a do EAS vira a chave de upload.

## 4. Página da loja (textos prontos)

**Nome do app** (até 30): `Finance`

> Se o nome "Finance" já estiver muito disputado na busca, dá para usar no título da loja algo como
> `Finance: controle de gastos` (o nome embaixo do ícone continua "Finance").

**Descrição curta** (até 80):

```
Controle gastos, cartões, dívidas e metas. Tudo no seu celular, sem criar conta.
```

**Descrição completa** (até 4000):

```
O Finance é um controle financeiro pessoal simples e completo. Seus dados ficam só no seu celular: não precisa criar conta, não tem anúncios e nada é enviado para servidores.

O DIA A DIA
• Lance receitas e despesas em segundos, com categoria, conta e data.
• Fotografe o recibo e o app preenche valor, data e loja para você.
• Despesas fixas e compras parceladas entram sozinhas nos próximos meses.
• Histórico agrupado por dia, com busca e filtros por período, valor, categoria e conta.

CARTÕES DE CRÉDITO
• Acompanhe a fatura aberta, fechada e vencida de cada cartão, com o limite usado.
• Importe a fatura em PDF ou CSV e confira antes de salvar.
• Cada compra entra no mês em que aconteceu; pagar a fatura não conta o gasto duas vezes.

PLANEJAMENTO
• Orçamento do mês e metas por categoria, com aviso quando chegar perto do limite.
• Metas de economia com quanto guardar por mês.
• Dívidas a pagar e a receber, com lembrete do vencimento.
• Assinaturas com o total por mês e alerta quando o preço muda.

VISÃO GERAL
• Saldo do mês, previsão até o fim do mês e saúde financeira com nota de 0 a 100.
• Análise de gastos por categoria, comparativo com o mês anterior e panorama do ano.
• Widgets na tela inicial com o saldo do mês e as próximas contas.

SEGURANÇA E BACKUP
• PIN e digital para abrir o app.
• Backup completo, que pode ser protegido com senha.
• Backup automático numa pasta que você escolher (por exemplo, no Google Drive).
• Importe extratos do banco (CSV, OFX ou PDF) e exporte relatórios em PDF ou CSV.
• Lixeira: o que você apaga fica 30 dias para restaurar.

DO SEU JEITO
• Tema escuro, claro ou automático, alto contraste e tamanho da letra ajustável.
```

**Categoria**: Finanças. **E-mail de contato**: o mesmo da política.

**Imagens**:

| Item | Arquivo / o que fazer |
|---|---|
| Ícone 512×512 | `assets/store/play-icon-512.png` |
| Imagem de destaque 1024×500 | `assets/store/feature-graphic.png` (fonte editável: `feature-graphic.svg`) |
| Capturas de tela (mín. 2, sugiro 6) | Tire no celular, no tema escuro, com dados de exemplo (não os seus de verdade): Início, Histórico, Cartões, Orçamento, nova transação, menu do perfil |

## 5. Conteúdo do app (formulários da Play Console)

**Política de privacidade**: o link do passo 2.

**Anúncios**: Não, o app não tem anúncios.

**Acesso ao app**: Todas as funções estão disponíveis sem restrições (não tem login). Se o revisor esbarrar no PIN, ele mesmo
cria um no primeiro acesso.

**Classificação de conteúdo** (questionário): categoria "Utilitário, produtividade, comunicação ou outro"; responda "Não" para
violência, conteúdo sexual, linguagem, drogas, jogos de azar, interação entre usuários e compartilhamento de localização.
Deve sair "Livre".

**Público-alvo**: 18 anos ou mais (é um app de finanças; evita as regras extras de apps para crianças).

**Recursos financeiros** (declaração obrigatória para todo app): marque que o app **não** oferece nenhum produto ou serviço
financeiro (empréstimo, pagamento, investimento, cripto etc.); é só uma ferramenta de controle pessoal.

**Segurança dos dados** — o que o app em si envia é só a consulta de atualizações (Expo). Respostas, seguindo o guia da Expo
para o `expo-updates` (https://docs.expo.dev/eas-update/store-privacy-declarations/):

- O app coleta ou compartilha algum dos tipos de dados exigidos? **Sim.**
- Dados criptografados em trânsito? **Sim** (tudo vai por HTTPS).
- Oferece forma de pedir a exclusão dos dados? **Sim** (pelo e-mail de contato; os dados do app em si se apagam com "Zerar
  dados do app" ou desinstalando).
- Tipos de dados:
  - **IDs do dispositivo ou outros IDs**: coletado, não compartilhado, não processado de forma temporária, obrigatório;
    finalidades: **Funcionalidade do app** e **Análise**.
  - **Informações e desempenho do app → Registros de falhas**: coletado, não compartilhado, não processado de forma
    temporária, obrigatório; finalidade: **Análise**.
- Todo o resto (informações financeiras, fotos, arquivos, nome): **não** marque. Ficam só no aparelho; o Google não conta como
  "coleta" o que nunca sai do celular.

**Permissões sensíveis**: depois de subir o `.aab`, confira em "Conteúdo do app" se a Play Console pede alguma declaração.
A de instalar pacotes não deve aparecer (foi removida). Se aparecer algo sobre alarmes exatos ou serviço em primeiro plano,
me mande o texto.

## 6. Teste fechado (obrigatório em conta pessoal nova)

1. Na Play Console: Testar → Teste fechado → criar faixa → subir o `.aab` → adicionar testadores (lista de e-mails de contas Google).
2. São pelo menos **12 testadores** inscritos **por 14 dias seguidos**. Convide uns 15–20 (amigos e família com Android),
   porque quem sair no meio zera a contagem dessa pessoa.
3. Peça para cada um entrar pelo link de inscrição, instalar pela Play Store e abrir o app de vez em quando nesses dias.
4. Depois dos 14 dias: "Solicitar acesso à produção" e responder o questionário sobre o teste (o que foi testado, o que mudou).

## 7. Produção

Com o acesso liberado: Produção → criar versão → usar o mesmo `.aab` (ou um mais novo) → enviar para revisão.
A revisão costuma levar de algumas horas a alguns dias.

## Checklist

- [ ] Conta de desenvolvedor criada
- [ ] E-mail de contato na política e na loja
- [ ] `npm run build:loja` e `.aab` baixado
- [ ] Cópia da chave do pacote novo guardada fora do projeto
- [ ] Página da loja: nome, descrições, ícone, imagem de destaque, capturas de tela
- [ ] Conteúdo do app: privacidade, anúncios, acesso, classificação, público-alvo, recursos financeiros, segurança dos dados
- [ ] Teste fechado com 12+ testadores por 14 dias
- [ ] Acesso à produção solicitado e versão enviada
