import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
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
 * Envelope único de erro da API:
 * { statusCode, code, message, path, timestamp }
 * - DomainError → status mapeado acima (domínio não conhece HTTP).
 * - HttpException (validação, guards) → status original.
 * - Qualquer outra coisa → 500 genérico + log (não vaza stack para o cliente).
 */
@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message: string | string[] = 'Erro interno do servidor';

    if (exception instanceof DomainError) {
      status =
        STATUS_BY_ERROR.find(([type]) => exception instanceof type)?.[1] ??
        HttpStatus.BAD_REQUEST;
      code = exception.code;
      message = exception.message;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      code = HttpStatus[status] ?? 'HTTP_ERROR';
      message =
        typeof body === 'object' && body !== null && 'message' in body
          ? (body as { message: string | string[] }).message
          : exception.message;
    } else {
      this.logger.error(
        `Erro não tratado em ${req.method} ${req.url}`,
        (exception as Error)?.stack,
      );
    }

    res.status(status).json({
      statusCode: status,
      code,
      message,
      path: req.url,
      timestamp: new Date().toISOString(),
    });
  }
}
