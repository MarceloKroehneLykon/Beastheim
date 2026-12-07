# Ficha de personagem Beastheim

Abra **[a ficha web](index.html)** no navegador, inclusive offline após baixar o repositório completo. Ela recalcula os valores ao editar, salva automaticamente neste navegador e oferece exportação/importação JSON. Faça backups pelo botão de exportação: limpar os dados do navegador pode apagar a ficha. Use **Imprimir / Salvar em PDF** para uma cópia com texto expandido.

O **[PDF preenchível](Beastheim-Ficha-Editavel.pdf)** contém campos AcroForm e cálculos em JavaScript. Use um leitor com suporte a JavaScript de formulário, como Adobe Acrobat Reader com JavaScript habilitado. Alguns leitores de navegador, celulares e visualizadores nativos não executam esses cálculos; nesses casos use a ficha web. O seletor de poder divino é filtrado pela divindade quando o JavaScript está ativo; sem ele, o PDF apresenta todos os poderes e a escolha deve ser conferida manualmente. A aparência e a impressão de campos longos podem variar entre leitores.

## Regras aplicadas

- Os valores de atributos são os de **Tormenta20 Jogo do Ano**. Informe o valor **base**, sem o bônus racial: a ficha soma automaticamente os [modificadores de raça](../racas.md) e usa o total em PV, Defesa e perícias. Os bônus raciais se aplicam também fora da forma animal. Lobo recebe +2 Constituição e Urso +1 Constituição.
- A ficha representa uma única classe, de nível 1 a 20. **Mago** usa a progressão de Arcanista, caminho Mago. Não há multiclasse automática.
- PV: valor inicial da classe + Constituição, mais ganho da classe + Constituição por nível posterior, com mínimo de 1 PV por nível; PM: ganho da classe por nível. Bônus de outras fontes são informados em PV/PM adicionais. Alterar Constituição recalcula retroativamente os PV.
- Perícias: metade do nível arredondada para baixo + atributo + treino (+2, +4 no nível 7, +6 no nível 15) + outros e penalidade de armadura quando aplicável. † identifica perícias treinadas; alguns usos de outras perícias também exigem treino. Cada Ofício representa uma especialidade; anote outras separadamente. A ficha não valida as perícias iniciais ou poderes escolhidos.
- Defesa: 10 + Destreza (limitada pelo campo opcional da armadura) + armadura + escudo + outros. Insira a penalidade de armadura como número negativo. O deslocamento base e demais modificadores são editáveis.
- As classes de sinergia são sugestões, não restrições. Os poderes de forma animal aparecem automaticamente ao selecionar a raça, com um campo separado para anotações. Ativar a forma animal aplica os bônus numéricos de Urso, Ovelha e Rato; para o Urso selecione Luta ou Pontaria. Outros efeitos raciais, habilidades, condições e modificadores situacionais são registrados manualmente. Os efeitos de fase lunar também são manuais.
- A punição é consultada pela combinação reino/deidade, incluindo as combinações sem consequência. Efeitos condicionais **não são aplicados automaticamente**: registre-os e ajuste outros bônus quando necessário. O campo de observação não altera a tabela de referência.
- PV/PM atuais, armas, custos de magia, itens, poderes e regras especiais não são validados ou recalculados automaticamente. Confira-os com o mestre e as fontes do cenário.

**Fichas antigas:** ao abrir dados salvos ou importar JSON da versão anterior, confira os atributos base. Se os valores já incluíam bônus raciais, remova-os dos campos base para evitar contagem dupla. A ficha exibe um aviso até você confirmar a conferência; seus dados anteriores não são sobrescritos automaticamente. PDFs antigos não são atualizados automaticamente; transfira os dados para o novo PDF e confira os atributos base.

Referências do projeto: [raças](../racas.md), [divindades](../Deuses/deuses.md) e [punições](../maldicoes.md). Para o funcionamento de atributos e progressão, consulte o livro de Tormenta20 Jogo do Ano e as [dúvidas frequentes da editora](https://jamboeditora.com.br/wp-content/uploads/2022/07/jamboeditora-t20-faq-1.2.pdf).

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
