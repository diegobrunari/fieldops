import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, map, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ApiError, GraphqlResponse } from './models';

/** Anexa o Bearer token às chamadas da API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  if (!token || !req.url.startsWith('/api')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};

export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Sem conexão com o servidor. Verifique se a API está rodando.';
    const body = err.error as (ApiError & GraphqlResponse) | null;
    if (body?.message) return body.message;
    // HTTP 400 do Apollo (query mal formada / variáveis inválidas) vem com errors[].
    if (body?.errors?.[0]?.message) return body.errors[0].message;
  }
  return 'Algo deu errado. Tente novamente.';
}

/**
 * GraphQL responde HTTP 200 mesmo com erro (vem em `errors[]`). Aqui convertemos
 * esse caso em HttpErrorResponse usando o `extensions.status` que o backend
 * preenche, para o resto do app tratar 401/403/422 como em qualquer API HTTP.
 */
function toHttpError(res: HttpResponse<GraphqlResponse>): HttpErrorResponse | null {
  const first = res.body?.errors?.[0];
  if (!first) return null;
  return new HttpErrorResponse({
    status: first.extensions?.status ?? 400,
    url: res.url ?? undefined,
    error: { code: first.extensions?.code ?? 'GRAPHQL_ERROR', message: first.message },
  });
}

/**
 * Tratamento central de erros: 401 com sessão ativa → volta ao login; demais →
 * snackbar com a mensagem que a API já devolve em português.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const snack = inject(MatSnackBar);
  return next(req).pipe(
    map((event) => {
      if (event instanceof HttpResponse) {
        const error = toHttpError(event as HttpResponse<GraphqlResponse>);
        if (error) throw error;
      }
      return event;
    }),
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        auth.isAuthenticated() // falha no próprio login não é "sessão expirada"
      ) {
        auth.logout();
        snack.open('Sua sessão expirou. Entre novamente.', 'Fechar', { duration: 5000 });
      } else {
        snack.open(errorMessage(err), 'Fechar', { duration: 6000 });
      }
      return throwError(() => err);
    }),
  );
};
