import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap, timer } from 'rxjs';
import { API } from './achat-api';

export type ApiState = 'unknown' | 'up' | 'down';

/** Polls the backend readiness (app + database) every 15 s for the toolbar status chip. */
@Injectable({ providedIn: 'root' })
export class ApiStatus {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<ApiState>('unknown');

  start(): void {
    timer(0, 15000)
      .pipe(
        switchMap(() =>
          this.http.get<{ status: string }>(`${API}/actuator/health/readiness`).pipe(
            map((health) => (health.status === 'UP' ? 'up' : 'down') as ApiState),
            catchError(() => of<ApiState>('down')),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => this.state.set(state));
  }
}
