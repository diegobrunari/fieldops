import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ApiError } from './models';

/** Anexa o Bearer token às chamadas da API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  if (!token || !req.url.startsWith('/api')) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};

export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Sem conexão com o servidor. Verifique se a API está rodando.';
    const body = err.error as ApiError | null;
    if (body?.message) return Array.isArray(body.message) ? body.message.join('; ') : body.message;
  }
  return 'Algo deu errado. Tente novamente.';
}

/**
 * Tratamento central de erros HTTP: 401 → volta ao login; demais → snackbar com a
 * mensagem que a API já devolve em português (envelope único do backend).
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const snack = inject(MatSnackBar);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        !req.url.endsWith('/auth/login')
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
