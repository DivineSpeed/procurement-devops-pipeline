import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { finalize, forkJoin } from 'rxjs';
import { AchatApi } from '../../core/achat-api';
import { Stock } from '../../core/models';
import { Notifier } from '../../core/notifier';
import { toApiDate } from '../../shared/dates';

interface Counter {
  label: string;
  icon: string;
  link: string;
  value: number;
}

/** A number from the indicator endpoints, or null when undefined (e.g. no factures in the period -> NaN). */
export function finiteOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="page">
      <div class="page-header"><h1>Tableau de bord</h1></div>
      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      }

      <div class="counters">
        @for (c of counters(); track c.label) {
          <a class="counter" [routerLink]="c.link">
            <mat-icon>{{ c.icon }}</mat-icon>
            <div class="value">{{ c.value }}</div>
            <div class="label">{{ c.label }}</div>
          </a>
        }
      </div>

      <div class="panels">
        <mat-card appearance="outlined">
          <mat-card-header><mat-card-title>Stocks sous le minimum</mat-card-title></mat-card-header>
          <mat-card-content>
            @for (s of lowStocks(); track s.idStock) {
              <div class="low">
                <span>{{ s.libelleStock }}</span>
                <span class="badge warn">{{ s.qte }} / min {{ s.qteMin }}</span>
              </div>
            } @empty {
              <p class="empty">Tous les stocks sont au-dessus du minimum</p>
            }
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-header><mat-card-title>Indicateurs sur une période</mat-card-title></mat-card-header>
          <mat-card-content>
            <form [formGroup]="period" (ngSubmit)="computeIndicators()" class="period">
              <mat-form-field appearance="outline">
                <mat-label>Période</mat-label>
                <mat-date-range-input [rangePicker]="picker">
                  <input matStartDate formControlName="start" placeholder="Début" />
                  <input matEndDate formControlName="end" placeholder="Fin" />
                </mat-date-range-input>
                <mat-datepicker-toggle matIconSuffix [for]="picker" />
                <mat-date-range-picker #picker />
              </mat-form-field>
              <button mat-flat-button type="submit" [disabled]="period.invalid">Calculer</button>
            </form>
            @if (indicatorsComputed()) {
              <div class="kpi">
                <span>Chiffre d'affaires encaissé</span>
                <strong>{{ chiffreAffaire() === null ? '—' : (chiffreAffaire() | number: '1.3-3') + ' DT' }}</strong>
              </div>
              <div class="kpi">
                <span>Taux de recouvrement</span>
                <strong>{{ recouvrement() === null ? '— (aucune facture)' : (recouvrement() | number: '1.0-1') + ' %' }}</strong>
              </div>
            }
          </mat-card-content>
        </mat-card>
      </div>
    </div>
  `,
  styles: `
    .counters {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .counter {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 14px;
      border-radius: 12px;
      text-decoration: none;
      color: inherit;
      background: var(--mat-sys-surface);
      box-shadow: var(--mat-sys-level1);
      mat-icon { color: var(--mat-sys-primary); }
      .value { font: var(--mat-sys-headline-medium); }
      .label { font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); }
    }
    .panels {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 16px;
    }
    .low, .kpi {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 0;
    }
    .period {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
    }
  `,
})
export class Dashboard {
  private readonly api = inject(AchatApi);
  private readonly notifier = inject(Notifier);

  protected readonly loading = signal(false);
  protected readonly counters = signal<Counter[]>([]);
  protected readonly lowStocks = signal<Stock[]>([]);
  protected readonly indicatorsComputed = signal(false);
  protected readonly chiffreAffaire = signal<number | null>(null);
  protected readonly recouvrement = signal<number | null>(null);

  protected readonly period = new FormGroup({
    start: new FormControl<Date | null>(new Date(new Date().getFullYear(), 0, 1), Validators.required),
    end: new FormControl<Date | null>(new Date(), Validators.required),
  });

  constructor() {
    this.loadCounters();
  }

  loadCounters(): void {
    this.loading.set(true);
    forkJoin({
      produits: this.api.produits(),
      stocks: this.api.stocks(),
      fournisseurs: this.api.fournisseurs(),
      factures: this.api.factures(),
      reglements: this.api.reglements(),
      operateurs: this.api.operateurs(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (d) => {
          this.counters.set([
            { label: 'Produits', icon: 'inventory_2', link: '/produits', value: d.produits.length },
            { label: 'Stocks', icon: 'warehouse', link: '/stocks', value: d.stocks.length },
            { label: 'Fournisseurs', icon: 'local_shipping', link: '/fournisseurs', value: d.fournisseurs.length },
            { label: 'Factures actives', icon: 'receipt_long', link: '/factures', value: d.factures.filter((f) => !f.archivee).length },
            { label: 'Règlements', icon: 'payments', link: '/reglements', value: d.reglements.length },
            { label: 'Opérateurs', icon: 'badge', link: '/operateurs', value: d.operateurs.length },
          ]);
          this.lowStocks.set(d.stocks.filter((s) => s.qte < s.qteMin));
        },
        error: (err) => this.notifier.error('Chargement du tableau de bord', err),
      });
  }

  computeIndicators(): void {
    const start = toApiDate(this.period.value.start);
    const end = toApiDate(this.period.value.end);
    if (!start || !end) {
      return;
    }
    forkJoin({
      ca: this.api.chiffreAffaire(start, end),
      taux: this.api.pourcentageRecouvrement(start, end),
    }).subscribe({
      next: ({ ca, taux }) => {
        this.chiffreAffaire.set(finiteOrNull(ca));
        this.recouvrement.set(finiteOrNull(taux));
        this.indicatorsComputed.set(true);
      },
      error: (err) => this.notifier.error('Calcul des indicateurs', err),
    });
  }
}
