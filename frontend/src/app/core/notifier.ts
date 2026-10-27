import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

/** Snackbar feedback for every API call. */
@Injectable({ providedIn: 'root' })
export class Notifier {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }

  error(action: string, err: unknown): void {
    this.snackBar.open(`${action} : ${describeError(err)}`, 'Fermer', { duration: 8000 });
  }
}

/** Human-readable reason for a failed HTTP call (Spring Boot error body: status + error). */
export function describeError(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'API injoignable';
    }
    if (err.status === 404) {
      return 'élément introuvable (404)';
    }
    if (err.status === 400) {
      return 'requête invalide (400)';
    }
    if (err.status >= 500) {
      return `erreur serveur (${err.status}) : l'élément est peut-être encore utilisé ailleurs`;
    }
    return `${err.status} ${err.statusText}`;
  }
  return 'erreur inattendue';
}
