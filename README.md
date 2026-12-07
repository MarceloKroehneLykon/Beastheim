# Beastheim

Beastheim é um cenário de fantasia sombria e épica para Tormenta20. O continente é dividido entre sete reinos, cada qual ligado a uma forma animal e a uma divindade. A paz é mantida pelo Tratado das Sete Coroas, assinado há vinte anos e agora ameaçado por conspirações e tensões entre os reinos.

## Personagens

Todos os habitantes possuem três formas: humana, híbrida e animal. A humana tem aparência humana; a híbrida combina corpo humanoide com características do animal do reino; a animal assume sua aparência bestial completa. São formas da mesma pessoa. Na humana, podem usar armas e magias, mas não habilidades raciais; na híbrida, podem usar os três; na animal, apenas habilidades raciais, sem armas ou conjuração de magias. O deslocamento básico é 9 m na humana e na híbrida e 12 m na animal, antes de modificadores. As habilidades raciais não custam PM nas formas que as permitem, salvo indicação contrária na habilidade; efeitos mágicos dessas habilidades, como Absorção Arcana, continuam disponíveis na forma animal. Os modificadores de atributos raciais permanecem nas três formas. Cada reino tem uma classe que combina naturalmente com sua cultura, mas os jogadores são livres para escolher qualquer classe ou divindade.

| Reino | Forma animal | Classe de sinergia | Governante | Aliado | Inimigo |
|---|---|---|---|---|---|
| Solária | Leão | Paladino | Rei Aurélio Valen | Alvura | Nocturna |
| Escória | Rato | Ladino | Rato-Rei Vesper | Nocturna | Veludo |
| Alvura | Ovelha | Clérigo | Suma-Pastora Helena | Solária | Uivo-Negro |
| Uivo-Negro | Lobo | Bárbaro | Chefe-Alfa Fenrir Krag | Forja-Funda | Alvura |
| Forja-Funda | Urso | Guerreiro | Grão-Senhor Torin Pedra-Firme | Uivo-Negro | Veludo |
| Veludo | Gato | Bardo | Duque Cassian Mirel | Solária | Escória |
| Nocturna | Morcego | Mago, Feiticeiro ou Bruxo | Arconte Malakor | Escória | Solária |

As regras das formas animais estão em [Raças e Formas Animais](racas.md); divindades, dogmas e poderes estão em [Os Sete Deuses](Deuses/deuses.md).

Crie seu personagem na [ficha web interativa](ficha/index.html) ou use a [ficha PDF preenchível](ficha/Beastheim-Ficha-Editavel.pdf). Consulte as [instruções da ficha](ficha/README.md) para detalhes de uso e compatibilidade.

## Guia do Jogador

Consulte o [Guia do Jogador em PDF](Beastheim-Guia-do-Jogador.pdf) ou o [HTML editável](guia_jogador/guia_do_jogador.html). A leitura segue boas-vindas e sessão zero → criação do personagem → mapa e história pública → povos, formas e consequências de devoção por reino → deuses → mito da criação → conferência final. Não inclui culpados ou projetos secretos da campanha.

As 14 ilustrações de deuses e povos foram refeitas no estilo de pintura dos governantes e súditos: sete deuses e sete povos, estes mostrando a forma híbrida ao lado da animal. Todos também possuem a forma humana; a comparação visual não concede um companheiro animal. Os novos PNGs ficam em `guia_jogador/ilustracoes`, em 1536 × 1024 px com borda branca de 32 px; as cópias otimizadas ficam em `_print`. A nova capa usa pergaminho, detalhes dourados e títulos em vinho, com os sete deuses em formas humanas reunidos numa pintura original em `guia_jogador/capa_deuses_humanos.png`. A capa antiga e o mapa anterior seguem arquivados, mas não são mais aplicados na exportação.

O [novo mapa continental](mapa-Beastheim-ilustrado.png) é compartilhado pelos guias do jogador e do mestre. Preserva a disposição dos seis reinos da superfície e identifica os reinos e suas capitais: Solária — Coroa do Meio-Dia; Alvura — Refúgio da Lã Branca; Uivo-Negro — Trono-da-Matilha; Forja-Funda — Cidadela Pedra-Firme; Veludo — Miravela; Nocturna — Agulha de Obsidiana. Escória não aparece no desenho, nos rótulos ou em recortes subterrâneos do mapa continental. Os nomes foram compostos separadamente sobre a pintura para garantir a grafia; o mapa é ilustrativo e não estabelece escala numérica. Os dois montadores geram cópias de impressão a partir do mesmo PNG. O mapa subterrâneo específico do guia do mestre permanece separado.

O sumário tem links, marcadores e páginas físicas em ordem crescente. O pergaminho cobre também as margens. As regras vêm dos documentos atuais de formas, deuses e maldições, sem preencher lacunas mecânicas por conta própria.

Para exportar preservando edições manuais do HTML:

```powershell
python -m pip install -r .\guia_mestre\requirements.txt
python .\guia_jogador\gerar_pdf.py
python .\tests\guia_jogador.test.py
```

O exportador compartilha o mecanismo de paginação e impressão do Guia do Mestre e requer Microsoft Edge. A exportação só atualiza sumário e páginas; não recompila textos. Para incorporar alterações das fontes, execute `python .\guia_jogador\montar_guia.py --rebuild` e exporte novamente. **A reconstrução substitui as edições manuais do HTML**; sem `--rebuild`, um arquivo existente não é sobrescrito. Os textos públicos herdados do guia anterior ficam em [Povos de Beastheim](guia_jogador/povos.md), e as orientações de leitura em [conteúdo editorial](guia_jogador/conteudo_editorial.html). A história importa apenas a parte anterior aos ganchos de campanha.

## Bestiário

Consulte o [bestiário ilustrado em PDF](bestiario/Bestiário%20de%20Beastheim.pdf) ou sua [versão HTML](bestiario/bestiario_de_beastheim.html). As fichas seguem a ordem alfabética do sumário dentro de cada categoria e reino, com ND, páginas crescentes e links para as fichas.

O fundo de pergaminho cobre a página inteira, inclusive as margens; o exportador aplica esse fundo diretamente ao PDF, pois a impressão do navegador não pinta a área das margens. Cada ficha apresenta nome e ND, ilustração, painéis de Vida (PV), Mana (PM), Defesa e Deslocamento, resistências Fort./Ref./Von. separadas e os demais textos. As 22 criaturas antes sem PM receberam reservas próprias para este bestiário; os PM existentes, custos de habilidades e demais valores foram preservados. Reservas menores representam criaturas físicas e reservas maiores representam ameaças espirituais ou sobrenaturais; não são uma fórmula oficial de Tormenta 20 e não acrescentam habilidades.

Para regenerar o PDF e atualizar automaticamente a paginação do sumário, execute na raiz do projeto:

```powershell
python .\bestiario\gerar_pdf.py
python .\tests\bestiario.test.py
```

A exportação requer Microsoft Edge e os pacotes Python `pypdf` e `Pillow`; a validação também usa `pymupdf` para conferir o fundo nas margens do PDF. As 65 ilustrações foram refeitas na pintura clássica de fantasia dos governantes, súditos e guias, sem contornos de quadrinhos: 64 criaturas e a cena do guardião pastor de Alvura. A capa reutiliza a nova ossada de crocodilo. Os PNGs atuais ficam em `bestiario/ilustracoes`, em 1536 × 1024 px com borda branca pura de 32 px; a exportação regenera as cópias otimizadas em `bestiario/_print`. As imagens antigas na raiz de `bestiario` foram preservadas.

## Habitantes dos reinos

Cada lista apresenta três habitantes de perfis diferentes, incluindo guardas e especialistas locais (ND 3, 5 e 7), além do governante do reino (ND 15). Os 28 personagens têm descrição e ficha de combate autoral no estilo do bestiário, com PV, PM, Defesa, Deslocamento, resistências, atributos, perícias, ataques, habilidades, equipamento e tática. Os 21 habitantes também têm prompts individuais de ilustração; os governantes não têm prompts. As fichas usam a forma humanoide, sem converter ND em nível de classe ou somar automaticamente bônus da forma animal.

- [Habitantes de Solária](reinos/solaria/habitantes_do_reino.md)
- [Habitantes de Alvura](reinos/alvura/habitantes_do_reino.md)
- [Habitantes de Escória](reinos/escoria/habitantes_do_reino.md)
- [Habitantes de Uivo-Negro](reinos/uivo-negro/habitantes_do_reino.md)
- [Habitantes de Forja-Funda](reinos/forja-funda/habitantes_do_reino.md)
- [Habitantes de Veludo](reinos/veludo/habitantes_do_reino.md)
- [Habitantes de Nocturna](reinos/nocturna/habitantes_do_reino.md)

## A crise

Forja-Funda fornece minério ao continente. Um carregamento saiu de Forja-Funda com destino a compradores de Veludo e foi roubado antes da entrega, na fronteira entre Forja-Funda e Veludo. Veludo é o destino comercial, não a origem do minério. Ao mesmo tempo, um alto inquisidor de Solária foi encontrado morto nos limites de Nocturna, com marcas que misturam garras de lobo e magia sombria.

Personagens de reinos, classes e devoções diferentes são reunidos como emissários neutros — ou sobreviventes de uma emboscada na fronteira — para descobrir quem está sabotando o Tratado das Sete Coroas antes da próxima Lua Cheia. Quando ela chegar, os exércitos de Kragor atingirão o auge do poder, e a guerra total poderá se tornar inevitável.

## Guia do Mestre

Consulte o [Guia do Mestre ilustrado em PDF](guia_mestre/Beastheim-Guia-do-Mestre.pdf) ou o [HTML editável](guia_mestre/guia_do_mestre.html). **Material com spoilers:** inclui os sete dossiês completos, mapas e imagens existentes, os 28 NPCs com descrições e fichas, segredos, a investigação de Dorian Vhal, desfechos e referências atuais de deuses, formas animais e maldições.

As [Terras Altas](guia_mestre/terras_altas.md) desenvolvem o tributo de Aureon a Lânis e o Coração da Primeira Alvorada. São ilhas primordiais ainda desconhecidas pelas coroas, distintas das Ilhas Serenas. Ninguém conhece a origem ou o interior das Serenas, nem mesmo Helena e os habitantes de Alvura; o Ritual da Ascensão é um projeto inspirado nelas, não sua origem. As [cinco criaturas de mana](guia_mestre/criaturas_das_terras_altas.md) têm fichas completas no Markdown e no PDF: ND 3, 5, 7, 9 e 12. Seus prompts usam 1536 × 1024 px e borda branca interna de 32 px; apenas as ilustrações dessas cinco criaturas ficam pendentes.

Os 21 habitantes ND 3, 5 e 7, incluindo os três de Veludo, têm novos retratos em `reinos/<reino>/habitantes_ilustrados`, com os governantes e súditos como referências do estilo de pintura. Os PNGs usam 1536 × 1024 px, com borda branca pura de 32 px. Retratos anteriores, governantes e galerias culturais foram preservados. A explicação geral das três formas aparece uma única vez no atlas; os quadros antigos de “duas peles” dos guias individuais não são importados.

Três melhorias aplicadas: painel de consulta rápida com atalhos; matriz de pistas redundantes e conexões dos segredos; relógios de facção com alternativas de intervenção e folhas de preparação. O sumário tem páginas físicas em ordem de leitura, links e marcadores no PDF. O fundo cobre também as margens.

A seção de pistas detalha 30 acontecimentos: seis cenas da crise, três ganchos por reino e três rotas para as Terras Altas. Cada um separa verdade dos bastidores, entrada em cena, apuração, revelação e seus limites, saídas e consequências. Há também conexões entre projetos, alternativas quando uma prova se perde e distinção explícita entre fatos da campanha e desdobramentos sugeridos.

A abertura segue a ordem de leitura: orientações e sessão zero → atlas → verdade da crise → elenco → cenas → condução → desfechos. As ferramentas de consulta (painel, pistas e relógios) vêm depois desse contexto, seguidas pelos dossiês dos reinos, Terras Altas e apêndices. O sumário e os marcadores acompanham a ordem física das páginas.

Para exportar **preservando edições manuais do HTML**, execute na raiz:

```powershell
python -m pip install -r .\guia_mestre\requirements.txt
python .\guia_mestre\gerar_pdf.py
python .\tests\guia_mestre.test.py
```

O exportador requer Microsoft Edge. Só o sumário e as referências de página são atualizados no HTML; os textos editados não são recompilados. Para incorporar mudanças nos documentos de origem, `python .\guia_mestre\montar_guia.py --rebuild` **substitui o HTML montado e suas edições manuais**; faça uma cópia dessas edições antes. Depois exporte novamente. Sem `--rebuild`, a montagem recusa sobrescrever um HTML existente.

Imagens originais e documentos dos reinos não são alterados. O guia reutiliza as cópias de impressão dos governantes e súditos e gera suas próprias cópias otimizadas dos novos retratos em `habitantes_ilustrados` e dos mapas gerais. Os prompts são publicados no Markdown, não nas páginas de leitura do livro. Valores e limites das novas criaturas e do Coração são autorais, não regras oficiais de Tormenta20.
