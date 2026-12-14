import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { GqlExceptionFilter } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';
import {
  BusinessRuleViolationError,
  ConflictError,
  DomainError,
  EntityNotFoundError,
  ForbiddenActionError,
  InvalidArgumentError,
  InvalidCredentialsError,
} from '../domain/domain-error';

/** Ordem importa: o primeiro "instanceof" que casar define o status. */
const STATUS_BY_ERROR: [
  abstract new (...args: never[]) => DomainError,
  number,
][] = [
  [InvalidArgumentError, HttpStatus.BAD_REQUEST],
  [EntityNotFoundError, HttpStatus.NOT_FOUND],
  [BusinessRuleViolationError, HttpStatus.UNPROCESSABLE_ENTITY],
  [ConflictError, HttpStatus.CONFLICT],
  [ForbiddenActionError, HttpStatus.FORBIDDEN],
  [InvalidCredentialsError, HttpStatus.UNAUTHORIZED],
];

/**
 * Em GraphQL a resposta HTTP é sempre 200 e os erros vão em `errors[]`.
 * Este filtro padroniza cada erro como:
 *   { message, extensions: { code, status } }
 * - DomainError → `code` do domínio + status equivalente (o domínio não conhece transporte).
 * - HttpException (validação, guards) → status original; mensagens de validação juntadas.
 * - Qualquer outra coisa → "Erro interno" + log (não vaza detalhes para o cliente).
 * O `status` em extensions deixa o frontend tratar 401/403 como faria no REST.
 */
@Catch()
export class DomainExceptionFilter implements GqlExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown): GraphQLError {
    if (exception instanceof GraphQLError) return exception;

    if (exception instanceof DomainError) {
      const status =
        STATUS_BY_ERROR.find(([type]) => exception instanceof type)?.[1] ??
        HttpStatus.BAD_REQUEST;
      return error(exception.message, exception.code, status);
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const raw =
        typeof body === 'object' && body !== null && 'message' in body
          ? (body as { message: string | string[] }).message
          : exception.message;
      const message = Array.isArray(raw) ? raw.join('; ') : raw;
      return error(message, HttpStatus[status] ?? 'HTTP_ERROR', status);
    }

    this.logger.error('Erro não tratado', (exception as Error)?.stack);
    return error(
      'Erro interno do servidor',
      'INTERNAL_ERROR',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

function error(message: string, code: string, status: number) {
  return new GraphQLError(message, { extensions: { code, status } });
}
