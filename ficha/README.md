# Ficha de personagem Beastheim

Abra **[a ficha web](index.html)** no navegador, inclusive offline após baixar o repositório completo. Ela recalcula os valores ao editar, salva automaticamente neste navegador e oferece exportação/importação JSON. Faça backups pelo botão de exportação: limpar os dados do navegador pode apagar a ficha. Use **Imprimir / Salvar em PDF** para uma cópia com texto expandido.

O **[PDF preenchível](Beastheim-Ficha-Editavel.pdf)** contém campos AcroForm e cálculos em JavaScript. Use um leitor com suporte a JavaScript de formulário, como Adobe Acrobat Reader com JavaScript habilitado. Alguns leitores de navegador, celulares e visualizadores nativos não executam esses cálculos; nesses casos use a ficha web. O seletor de poder divino é filtrado pela divindade quando o JavaScript está ativo; sem ele, o PDF apresenta todos os poderes e a escolha deve ser conferida manualmente. A aparência e a impressão de campos longos podem variar entre leitores.

## Regras aplicadas

- Os valores de atributos são os de **Tormenta20 Jogo do Ano**. Informe o valor **base**, sem o bônus racial: a ficha soma automaticamente os [modificadores de raça](../racas.md) e usa o total em PV, Defesa e perícias. Os bônus raciais se aplicam também fora da forma animal. Lobo recebe +2 Constituição e Urso +1 Constituição.
- Na ficha web, escolha **Compra por pontos** para distribuir os 10 pontos iniciais com os botões + e −. Cada base varia de −1 a 4; os custos totais são −1, 0, 1, 2, 4 e 7, respectivamente. A raça é somada depois e não consome pontos. A ficha impede aumentos acima do orçamento e informa pontos não utilizados. Dados antigos não são alterados ao trocar de método; caso não se enquadrem na compra, ajuste-os no modo manual. Use o modo manual para rolagens e aumentos posteriores à criação.
- A ficha representa uma única classe, de nível 1 a 20. **Mago** usa a progressão de Arcanista, caminho Mago. Não há multiclasse automática.
- PV: valor inicial da classe + Constituição, mais ganho da classe + Constituição por nível posterior, com mínimo de 1 PV por nível. PM: ganho da classe por nível; na ficha web, Bardo e Paladino somam Carisma, Clérigo soma Sabedoria e Mago soma Inteligência uma vez ao total. Bônus de outras fontes são informados em PV/PM adicionais. Se você já havia colocado o atributo em PM adicionais, remova-o para evitar contagem dupla. O PDF ainda não soma esse atributo automaticamente. Alterar Constituição recalcula retroativamente os PV.
- Perícias: metade do nível arredondada para baixo + atributo + treino (+2, +4 no nível 7, +6 no nível 15) + outros e penalidade de armadura quando aplicável. † identifica perícias treinadas; alguns usos de outras perícias também exigem treino. Cada Ofício representa uma especialidade; anote outras separadamente. A classe e a origem preenchem seus treinamentos fixos e escolhas; Inteligência concede treinamentos adicionais, e a ficha bloqueia escolhas que excedam o limite.
- Origens: escolha dois benefícios entre as opções apresentadas: duas perícias, dois poderes ou um de cada. Amnésico recebe Lembranças Graduais além de uma perícia e um poder escolhidos pelo mestre. Os poderes de origem precisam ter pré-requisitos e efeitos conferidos e aplicados manualmente; escolhas abertas de poderes são registradas pelo nome. A conversão de perícias duplicadas ainda precisa de decisão manual. Ao abrir uma ficha anterior, a ficha preserva e mostra as escolhas antigas para revisão, sem concedê-las automaticamente.
- Poderes de classe: o catálogo e os pré-requisitos ainda precisam ser revisados para a edição Jogo do Ano 2022. A validação não garante que uma escolha seja válida. Requisitos que a ficha não consegue interpretar bloqueiam a seleção; para requisitos de magia, registre os nomes exatos em “Magias, CDs e recursos”, um por linha.
- Habilidades de classe: a ficha exibe características e alguns valores máximos de progressão; esses valores não consomem PM automaticamente. Na ficha web, Instinto Selvagem altera Percepção e Reflexos. Vitalidade, Esquiva, Saque Rápido, Mente Criminosa, Sombra, Gatuno, Poder Mágico, Totem Espiritual, Fúria da Savana, Virtudes Paladinescas e Pele de Ferro/Aço alteram os totais correspondentes; outros efeitos desses poderes permanecem manuais. Para Pele de Ferro/Aço, informe o tipo de armadura. O Bardo pode ativar a Inspiração e escolher seu bônus disponível; o Paladino pode ativar Aura Sagrada a partir do 3º nível; o Ladino pode ativar Fuga Formidável quando possuir o poder válido. Desative esses efeitos quando terminarem. Não repita esses bônus nos campos adicionais. Outros efeitos ainda exigem ajuste manual; confira-os com o livro e o mestre.
- Defesa: 10 + Destreza (limitada pelo campo opcional da armadura) + armadura + escudo + outros. Insira a penalidade de armadura como número negativo. O deslocamento base e demais modificadores são editáveis.
- Inventário web: cadastre cada item com nome, descrição, quantidade e peso em espaços. A ficha soma a carga, calcula o limite `10 + 2 × Força` (ou `10 + Força` quando Força é negativa) e o máximo de duas vezes esse limite. Acima do limite, aplica penalidade de armadura −5 e reduz o deslocamento em 3 m; acima do máximo, sinaliza que a carga não é permitida. Itens sem peso podem ficar nas anotações.
- As classes de sinergia são sugestões, não restrições. Os poderes de forma animal aparecem automaticamente ao selecionar a raça, com um campo separado para anotações. Ativar a forma animal aplica os bônus numéricos de Urso, Ovelha e Rato; para o Urso selecione Luta ou Pontaria. Outros efeitos raciais, habilidades, condições e modificadores situacionais são registrados manualmente. Os efeitos de fase lunar também são manuais.
- A punição é consultada pela combinação reino/deidade, incluindo as combinações sem consequência. Efeitos condicionais **não são aplicados automaticamente**: registre-os e ajuste outros bônus quando necessário. O campo de observação não altera a tabela de referência.
- PV/PM atuais, armas, custos de magia, itens, poderes e regras especiais não são validados ou recalculados automaticamente. Confira-os com o mestre e as fontes do cenário.

**Fichas antigas:** ao abrir dados salvos ou importar JSON da versão anterior, confira os atributos base. Se os valores já incluíam bônus raciais, remova-os dos campos base para evitar contagem dupla. A ficha exibe um aviso até você confirmar a conferência; seus dados anteriores não são sobrescritos automaticamente. PDFs antigos não são atualizados automaticamente; transfira os dados para o novo PDF e confira os atributos base.

Referências do projeto: [raças](../racas.md), [divindades](../Deuses/deuses.md) e [punições](../Deuses/maldicoes.md). Para o funcionamento de atributos e progressão, consulte o livro de Tormenta20 Jogo do Ano e as [dúvidas frequentes da editora](https://jamboeditora.com.br/wp-content/uploads/2022/07/jamboeditora-t20-faq-1.2.pdf).

## Regenerar e testar

Com Python, `reportlab` e `pypdf` instalados:

```sh
python ficha/gerar_dados.py
python ficha/gerar_pdf.py
node tests/regras.test.js
python tests/pdf.test.py
python tests/guia.test.py
```

O primeiro comando extrai os poderes divinos, poderes raciais e punições dos arquivos Markdown do projeto; execute ambos os geradores depois de alterar essas regras. A ficha web não precisa de dependências ou servidor.
