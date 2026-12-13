# FieldOps — gestão de equipes em campo

Projeto de teste técnico inspirado no Field Control. O gestor cadastra clientes e colaboradores, cria ordens de serviço (OS) e acompanha tudo num painel com mapa. O técnico vê a própria agenda no celular e registra deslocamento, check-in com GPS e conclusão.

**Stack:** NestJS 11 + TypeORM + PostgreSQL no backend; Angular 21 + Angular Material + Leaflet no frontend. São as versões mais adotadas que estão em suporte de segurança.

## Como rodar

Precisa de Node.js 22 ou mais novo. Abra três terminais:

```powershell
cd backend; npm.cmd install; npm.cmd run db:dev
```

```powershell
cd backend; npm.cmd run start:dev
```

```powershell
cd frontend; npm.cmd install; npm.cmd start
```

- `db:dev` sobe um PostgreSQL embutido (não precisa instalar Postgres nem Docker).
- A API sobe em http://localhost:3000/api, cria as tabelas sozinha e, na primeira vez, popula dados de exemplo. A documentação da API (Swagger) fica em http://localhost:3000/api/docs.
- O sistema abre em http://localhost:4200.

`npm.cmd` em vez de `npm` porque o PowerShell desta máquina bloqueia scripts `.ps1`.

### Usuários de exemplo

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@fieldops.local | Admin@123 |
| Gestora | gestor@fieldops.local | Gestor@123 |
| Técnico | carlos@fieldops.local (também ana@ e joao@) | Tecnico@123 |

Na tela de login há atalhos que preenchem essas contas.

## O que dá para fazer

- **Gestor:** painel com as OS por etapa, mapa da equipe e dos clientes e carga de cada técnico. Também cadastra clientes e colaboradores (com login opcional para o técnico), cria OS, agenda/reagenda e cancela.
- **Técnico:** agenda com as próprias OS; inicia deslocamento, faz check-in (o sistema registra a distância até o cliente) e conclui com um relato. Também pode enviar a localização atual.
- **Ciclo da OS:** Aberta → Agendada → Em deslocamento → Em execução → Concluída (ou Cancelada). Cada mudança fica no histórico da OS, com quem fez e quando.

## Arquitetura

O backend segue DDD com clean architecture, sem levar as regras ao extremo. Cada área do negócio é um módulo com quatro pastas:

```
backend/src/modules/<área>/
  domain/          regras de negócio puras (entidades e validações), sem NestJS nem banco
  application/     casos de uso: carregam a entidade, aplicam a regra e salvam
  infrastructure/  acesso ao banco (TypeORM)
  presentation/    controllers HTTP e validação de entrada
```

| Módulo | Responsabilidade |
|---|---|
| `identity` | Login (JWT) e perfis: admin, gestor, técnico |
| `workforce` | Colaboradores e última localização |
| `customers` | Clientes, endereço e CPF/CNPJ |
| `service-orders` | Ordens de serviço: o centro do sistema |

Principais escolhas:

- **A regra da OS mora na entidade** (`service-order.entity.ts`). As transições permitidas ficam numa tabela só (`service-order-status.ts`). Qualquer tentativa fora do fluxo vira erro 422 com mensagem em português.
- **Toda rota exige login por padrão**; as poucas públicas são marcadas explicitamente. O técnico só enxerga e mexe nas próprias OS; só gestor/admin cancela ou reagenda.
- **Listagens e painel** usam consultas SQL com JOIN (`typeorm-service-order.read-model.ts`), em vez de montar entidade por entidade.
- **Migrations** criam o banco; ele nunca é alterado "automaticamente" a partir do código.

O frontend usa componentes standalone e signals (padrão do Angular 21), com uma tela por arquivo em `frontend/src/app/features/`.

## Testes

```powershell
cd backend; npm.cmd test
```

```powershell
cd frontend; npx ng test --watch=false
```

Os testes cobrem as regras do domínio: fluxo da OS, validações, distância do check-in, CPF/CNPJ e a permissão do técnico.

## Fora do escopo (próximos passos naturais)

Fotos e assinatura no atendimento, modo offline para o técnico, notificações e suporte a várias empresas no mesmo sistema.
