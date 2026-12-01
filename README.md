# Comunidade Batista Vida Plena (CBVP)

Website institucional da **Comunidade Batista Vida Plena**.

## 🚀 Tecnologias Utilizadas
- HTML5
- CSS3 (Flexbox e CSS Grid)
- JavaScript Vanilla
- Font Awesome (Ícones)

## 📁 Estrutura do Projeto
- `index.html` - Página Inicial com carrossel dinâmico
- `sobre.html` - História, Pilares e Liderança Pastoral
- `programacao.html` - Horários e cultos semanais
- `ebd.html` - Informações da Escola Bíblica
- `areas.html` - Áreas de atuação da igreja
- `contribuicao.html` - Dados bancários e Copiar Chave PIX
- `missoes.html` - Visão missionária e sistema OMF (,07)
- `contato.html` - Formulário de contato e triagem
- area-restitra.html`` - Acesso ao banco de dados da membresia.
## AREA-RESTRITA
# Sistema de Gestão de Membresia e Histórico Eclesiástico — CBVP

## 1. Descrição do Minimundo e Premissas do Sistema
Este projeto implementa a camada de persistência relacional do **Sistema de Gestão de Membresia da Comunidade Batista Vida Plena (CBVP)**, concebido para substituir registos manuais por uma base de dados normalizada até a **Terceira Forma Normal (3FN)**.

### Regras de Negócio e Conformidade
* **Identificação Única:** Cada membro recebe um código institucional único (`id_membro` no formato `VP[Ano]-[Sequencial]`).
* **Privacidade e LGPD:** Por minimização de dados, o esquema não armazena documentos sensíveis (como CPF ou RG) nem registos médicos.
* **Quórum e Dependentes:** Filhos não batizados ou menores não membros são registados separadamente na tabela `dependentes_filhos`, evitando que sejam contabilizados no quórum assemblear.
* **Preservação Histórica:** Vínculos ministeriais (`membro_area_atuacao`) e mandatos de diretoria (`historico_cargos`) mantêm histórico temporal através das colunas `data_inicio` e `data_fim`, evitando exclusões destrutivas do passado eclesiástico.
* **Dados Fictícios:** Todos os registos utilizados nos scripts de povoamento e testes são fictícios, criados exclusivamente para validação académica das restrições de integridade.

---

## 2. Estrutura do Modelo Lógico (9 Tabelas)
1. **`status_membro`**: Domínio das situações cadastrais (`Ativo`, `Inativo`, `Transferido`, `Falecido`).
2. **`areas_servico`**: Domínio dos ministérios e departamentos da igreja.
3. **`cargos`**: Domínio dos cargos estatutários de diretoria.
4. **`funcoes_area`**: Especialidades vinculadas a cada área ministerial via FK (`id_area`).
5. **`membros`**: Entidade central com dados pessoais, vida eclesiástica, status (`id_status`) e autorrelacionamentos familiares (`id_mae`, `id_pai`, `id_conjuge`).
6. **`dependentes_filhos`**: Filhos não membros vinculados ao membro responsável (`id_responsavel`).
7. **`membro_area_atuacao`**: Histórico temporal de atuação ministerial (`id_membro`, `id_area`, `id_funcao`).
8. **`membro_area_interesse`**: Fila cronológica de interesse voluntário por área e função.
9. **`historico_cargos`**: Registo de mandatos eletivos e atas de nomeação (`id_membro`, `id_cargo`).

---

## 3. Pré-requisitos e Configuração do Ambiente
* **SGBD:** PostgreSQL 15 ou superior.
* **Ferramenta de Gestão:** Supabase Studio (*SQL Editor* / *Table Editor*) ou PGAdmin 4.
* **Configuração Inicial:**
  1. Criar uma base de dados PostgreSQL dedicada ao projeto (porta padrão `5432`) utilizando o schema `public`.
  2. Garantir que a verificação de chaves estrangeiras (`FOREIGN KEY`) e restrições `NOT NULL` estejam ativas antes de iniciar a carga.

---

## 4. Ordem Recomendada de Execução dos Scripts
Para respeitar a hierarquia de chaves primárias (`PK`) e estrangeiras (`FK`) sem erros de dependência referencial, execute os scripts na seguinte sequência:

1. **`01_ddl_estrutura.sql` (Criação das Tabelas):** Criação das tabelas de domínio primeiro (`status_membro`, `areas_servico`, `cargos`), seguidas por `funcoes_area`, `membros` e, por fim, as tabelas dependentes e associativas (`dependentes_filhos`, `membro_area_atuacao`, `membro_area_interesse`, `historico_cargos`).
2. **`02_dml_insert.sql` (Povoamento Inicial):** Inserção dos domínios base, cadastro dos membros titulares, atualização do vínculo recíproco de cônjuge e carga das tabelas associativas.
3. **`03_dml_select.sql` (Consultas Exploratórias):** Validação dos cruzamentos relacionais (`INNER JOIN` e `LEFT JOIN`) com filtros (`WHERE`), ordenação (`ORDER BY`) e paginação (`LIMIT`).
4. **`04_dml_update.sql` (Atualizações Controladas):** Alteração de contactos, encerramento temporal de atuações/mandatos (`data_fim`) e registo de transferência eclesiástica filtrados por PK.
5. **`05_dml_delete.sql` (Exclusões Seguras):** Remoção controlada de itens da fila de interesses, transição de dependente batizado para membro titular e exclusão de função sem dependências ativas.
