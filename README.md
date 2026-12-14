# FieldOps — gestão de equipes em campo

Projeto de teste técnico inspirado no Field Control. O gestor cadastra clientes e colaboradores, cria ordens de serviço (OS) e acompanha tudo num painel com mapa. O técnico vê a própria agenda no celular e registra deslocamento, check-in com GPS e conclusão.

**Stack:** NestJS 11 + GraphQL (Apollo) + TypeORM + PostgreSQL no backend; Angular 21 + Angular Material + Leaflet no frontend. São as versões mais adotadas que estão em suporte de segurança.

## Como rodar

Precisa de Node.js 22 ou mais novo. Na raiz do projeto:

```powershell
npm.cmd install
```

```powershell
npm.cmd run dev
```

O `dev` sobe banco, API e frontend juntos, cada um com sua cor no terminal. Para subir separado (útil no VS Code, um terminal para cada): `npm.cmd run db`, `npm.cmd run api` e `npm.cmd run web`.

- `db:dev` sobe um PostgreSQL embutido (não precisa instalar Postgres nem Docker).
- A API GraphQL sobe em http://localhost:3000/api/graphql, cria as tabelas sozinha e, na primeira vez, popula dados de exemplo (clientes e técnicos em São José do Rio Preto). Abrindo esse endereço no navegador aparece o GraphiQL, onde dá para explorar o schema e testar as operações. O schema gerado fica salvo em `backend/schema.gql`.
- O sistema abre em http://localhost:4200.

`npm.cmd` em vez de `npm` porque o PowerShell desta máquina bloqueia scripts `.ps1`.

Se o terminal do banco for fechado sem Ctrl+C, o próximo `db` limpa sozinho a trava que o Postgres deixa para trás.

### Usuários de exemplo

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@fieldops.local | Admin@123 |
| Gestora | gestor@fieldops.local | Gestor@123 |
| Técnico | carlos@fieldops.local (também ana@ e joao@) | Tecnico@123 |

Na tela de login há atalhos que preenchem essas contas.

## O que dá para fazer

- **Gestor:** painel com as OS por etapa, mapa da equipe e dos clientes e carga de cada técnico. O painel se atualiza sozinho (WebSocket) quando uma OS é criada ou muda de etapa e quando um técnico envia a posição. Também cadastra clientes e colaboradores (com login opcional para o técnico), cria OS, agenda/reagenda e cancela.
- **Inativar técnico:** antes de inativar, o sistema confere as OS dele. As agendadas passam para um substituto escolhido na hora, com o mesmo horário. Se ele estiver em atendimento, a inativação espera a OS ser concluída ou cancelada, para nenhuma OS ficar sem responsável.
- **Técnico:** agenda com as próprias OS; inicia deslocamento, faz check-in (o sistema registra a distância até o cliente) e encerra em duas etapas: preenche o relato, quem acompanhou no local e a conferência com o cliente, revisa um comprovante e confirma. Também pode enviar a localização atual.
- **Ciclo da OS:** Aberta → Agendada → Em deslocamento → Em execução → Concluída (ou Cancelada). Cada mudança fica no histórico da OS, com quem fez e quando.

## Arquitetura

O repositório é um monorepo com npm workspaces: `backend/` (API) e `frontend/` (web) num só lugar, com uma instalação e scripts únicos na raiz.

O backend segue DDD com clean architecture, sem levar as regras ao extremo. Cada área do negócio é um módulo com quatro pastas:

```
backend/src/modules/<área>/
  domain/          regras de negócio puras (entidades e validações), sem NestJS nem banco
  application/     casos de uso: carregam a entidade, aplicam a regra e salvam
  infrastructure/  acesso ao banco (TypeORM)
  presentation/    resolvers GraphQL (queries e mutations) e validação de entrada
```

| Módulo | Responsabilidade |
|---|---|
| `identity` | Login (JWT) e perfis: admin, gestor, técnico |
| `workforce` | Colaboradores e última localização |
| `customers` | Clientes, endereço e CPF/CNPJ |
| `service-orders` | Ordens de serviço: o centro do sistema |

Principais escolhas:

- **A regra da OS mora na entidade** (`service-order.entity.ts`). As transições permitidas ficam numa tabela só (`service-order-status.ts`). Qualquer tentativa fora do fluxo vira um erro GraphQL com mensagem em português e `extensions: { code, status }` (status 422, no padrão HTTP).
- **Toda operação exige login por padrão**; as públicas (`login` e `health`) são marcadas explicitamente. O técnico só enxerga e mexe nas próprias OS; só gestor/admin cancela ou reagenda.
- **Listagens e painel** usam consultas SQL com JOIN (`typeorm-service-order.read-model.ts`), em vez de montar entidade por entidade.
- **GraphQL code-first:** os tipos do schema são classes TypeScript com decorators, ao lado dos resolvers. Os casos de uso e o domínio não mudaram ao trocar REST por GraphQL; só a camada `presentation`. No frontend, um cliente mínimo (`GraphqlClient`, um POST com query e variáveis) substitui o Apollo Client, que não faria falta aqui.
- **Tempo real:** os casos de uso publicam avisos por uma interface (`LiveEvents`); a implementação atual entrega via GraphQL subscription (WebSocket, protocolo graphql-ws). O token vai na abertura da conexão e passa pelo mesmo guard das queries.
- **Migrations** criam o banco; ele nunca é alterado "automaticamente" a partir do código.

O frontend usa componentes standalone e signals (padrão do Angular 21), com uma tela por arquivo em `frontend/src/app/features/`.

## Testes

```powershell
cd backend; npm.cmd test
```

```powershell
cd frontend; npx ng test --watch=false
```

Os testes cobrem as regras do domínio: fluxo da OS, validações, distância do check-in, CPF/CNPJ e a permissão do técnico. No frontend, também a montagem dos marcadores do mapa.

## Fora do escopo (próximos passos naturais)

Fotos e assinatura digital no encerramento, modo offline para o técnico, notificações e suporte a várias empresas no mesmo sistema.
