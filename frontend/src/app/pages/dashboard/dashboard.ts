import { Component, computed, inject, signal } from '@angular/core';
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
import { Facture, Reglement, Stock } from '../../core/models';
import { Notifier } from '../../core/notifier';
import { toApiDate } from '../../shared/dates';
import { PageHeader } from '../../shared/page-header';

interface Counter {
  label: string;
  icon: string;
  link: string;
  value: number;
  tone: string;
}

/** A number from the indicator endpoints, or null when undefined (e.g. no factures in the period -> NaN). */
export function finiteOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Bar geometry for the stock chart: quantity and minimum as percentages of the largest value. */
export function stockBars(stocks: Stock[]): { stock: Stock; width: number; min: number; low: boolean }[] {
  const max = Math.max(1, ...stocks.map((s) => Math.max(s.qte, s.qteMin)));
  return stocks.map((s) => ({
    stock: s,
    width: (s.qte / max) * 100,
    min: (s.qteMin / max) * 100,
    low: s.qte < s.qteMin,
  }));
}

@Component({
  selector: 'app-dashboard',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    PageHeader,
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
      <app-page-header icon="dashboard" title="Tableau de bord" subtitle="Vue d'ensemble des achats, des stocks et des paiements" />
      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      }

      <div class="counters">
        @for (c of counters(); track c.label) {
          <a class="counter" [routerLink]="c.link" [style.--tone]="c.tone">
            <div class="icon"><mat-icon>{{ c.icon }}</mat-icon></div>
            <div>
              <div class="value">{{ c.value }}</div>
              <div class="label">{{ c.label }}</div>
            </div>
          </a>
        }
      </div>

      <div class="panels">
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Niveaux de stock</mat-card-title>
            <mat-card-subtitle>Quantité disponible (barre) et seuil minimal (repère)</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            @for (b of bars(); track b.stock.idStock) {
              <div class="bar-row">
                <div class="bar-label">
                  <span>{{ b.stock.libelleStock }}</span>
                  <span [class.alert]="b.low">{{ b.stock.qte }} / min {{ b.stock.qteMin }}</span>
                </div>
                <div class="track">
                  <div class="fill" [class.low]="b.low" [style.width.%]="b.width"></div>
                  <div class="min-mark" [style.left.%]="b.min"></div>
                </div>
              </div>
            } @empty {
              <p class="empty"><mat-icon>warehouse</mat-icon>Aucun stock</p>
            }
            @if (lowCount() > 0) {
              <p class="hint alert"><mat-icon>warning</mat-icon>{{ lowCount() }} stock(s) sous le minimum</p>
            }
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Factures et paiements</mat-card-title>
            <mat-card-subtitle>{{ factures().length }} facture(s), {{ reglements().length }} règlement(s)</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <div class="split">
              <div class="part active" [style.flex]="activeCount() || 0.0001"></div>
              <div class="part cancelled" [style.flex]="cancelledCount() || 0.0001"></div>
            </div>
            <div class="legend">
              <span><i class="active"></i>Actives : {{ activeCount() }}</span>
              <span><i class="cancelled"></i>Annulées : {{ cancelledCount() }}</span>
            </div>
            <div class="kpi"><span>Montant facturé (actives)</span><strong>{{ billed() | number: '1.3-3' }} DT</strong></div>
            <div class="kpi"><span>Montant encaissé</span><strong>{{ collected() | number: '1.3-3' }} DT</strong></div>
            <div class="kpi"><span>Reste à encaisser</span><strong>{{ outstanding() | number: '1.3-3' }} DT</strong></div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Indicateurs sur une période</mat-card-title>
            <mat-card-subtitle>Calculés par l'API Spring Boot</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <form [formGroup]="period" (ngSubmit)="computeIndicators()" class="period">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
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
    .counters { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .counter {
      display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 14px;
      text-decoration: none; color: inherit; background: var(--mat-sys-surface); box-shadow: var(--mat-sys-level1);
      border-left: 4px solid var(--tone); transition: box-shadow 0.15s;
      &:hover { box-shadow: var(--mat-sys-level2); }
      .icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; color: var(--tone);
        background: color-mix(in srgb, var(--tone) 14%, transparent); }
      .value { font: var(--mat-sys-headline-small); }
      .label { font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); }
    }
    .panels { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 16px; }
    mat-card-content { padding-top: 12px; }
    .bar-row { margin-bottom: 12px; }
    .bar-label { display: flex; justify-content: space-between; font: var(--mat-sys-body-medium); margin-bottom: 4px; }
    .track { position: relative; height: 12px; border-radius: 6px; background: var(--mat-sys-surface-container-high); }
    .fill { height: 100%; border-radius: 6px; background: var(--mat-sys-primary); &.low { background: var(--mat-sys-error); } }
    .min-mark { position: absolute; top: -3px; width: 2px; height: 18px; background: var(--mat-sys-on-surface); }
    .alert { color: var(--mat-sys-error); font-weight: 500; }
    .hint { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; }
    .split { display: flex; height: 14px; border-radius: 7px; overflow: hidden; margin-bottom: 8px; }
    .part.active, i.active { background: #2e7d32; }
    .part.cancelled, i.cancelled { background: var(--mat-sys-error); }
    .legend { display: flex; gap: 16px; margin-bottom: 8px; font: var(--mat-sys-body-medium);
      i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; } }
    .kpi { display: flex; justify-content: space-between; align-items: center; padding: 6px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant); &:last-child { border-bottom: none; } }
    .period { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 8px; }
  `,
})
export class Dashboard {
  private readonly api = inject(AchatApi);
  private readonly notifier = inject(Notifier);

  protected readonly loading = signal(false);
  protected readonly counters = signal<Counter[]>([]);
  protected readonly stocks = signal<Stock[]>([]);
  protected readonly factures = signal<Facture[]>([]);
  protected readonly reglements = signal<Reglement[]>([]);
  protected readonly indicatorsComputed = signal(false);
  protected readonly chiffreAffaire = signal<number | null>(null);
  protected readonly recouvrement = signal<number | null>(null);

  protected readonly bars = computed(() => stockBars(this.stocks()));
  protected readonly lowCount = computed(() => this.stocks().filter((s) => s.qte < s.qteMin).length);
  protected readonly activeCount = computed(() => this.factures().filter((f) => !f.archivee).length);
  protected readonly cancelledCount = computed(() => this.factures().filter((f) => f.archivee).length);
  protected readonly billed = computed(() =>
    this.factures().filter((f) => !f.archivee).reduce((sum, f) => sum + (f.montantFacture - (f.montantRemise ?? 0)), 0),
  );
  protected readonly collected = computed(() => this.reglements().reduce((sum, r) => sum + r.montantPaye, 0));
  protected readonly outstanding = computed(() => Math.max(0, this.billed() - this.collected()));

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
          this.stocks.set(d.stocks);
          this.factures.set(d.factures);
          this.reglements.set(d.reglements);
          this.counters.set([
            { label: 'Produits', icon: 'inventory_2', link: '/produits', value: d.produits.length, tone: '#1565c0' },
            { label: 'Stocks', icon: 'warehouse', link: '/stocks', value: d.stocks.length, tone: '#00838f' },
            { label: 'Fournisseurs', icon: 'local_shipping', link: '/fournisseurs', value: d.fournisseurs.length, tone: '#6a1b9a' },
            { label: 'Factures actives', icon: 'receipt_long', link: '/factures', value: d.factures.filter((f) => !f.archivee).length, tone: '#2e7d32' },
            { label: 'Règlements', icon: 'payments', link: '/reglements', value: d.reglements.length, tone: '#ef6c00' },
            { label: 'Opérateurs', icon: 'badge', link: '/operateurs', value: d.operateurs.length, tone: '#455a64' },
          ]);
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
