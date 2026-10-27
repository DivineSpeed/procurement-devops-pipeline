import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNativeDateAdapter } from '@angular/material/core';
import { of } from 'rxjs';
import { AchatApi } from '../../core/achat-api';
import { Dashboard, finiteOrNull, stockBars } from './dashboard';

const apiMock = {
  produits: () => of([{ idProduit: 1 }, { idProduit: 2 }]),
  stocks: () =>
    of([
      { idStock: 1, libelleStock: 'Depot A', qte: 3, qteMin: 10 },
      { idStock: 2, libelleStock: 'Depot B', qte: 50, qteMin: 10 },
    ]),
  fournisseurs: () => of([{ idFournisseur: 1 }]),
  factures: () =>
    of([
      { idFacture: 1, archivee: false, montantFacture: 1000, montantRemise: 100 },
      { idFacture: 2, archivee: true, montantFacture: 500, montantRemise: 0 },
    ]),
  reglements: () => of([{ idReglement: 1, montantPaye: 400, montantRestant: 500 }]),
  operateurs: () => of([{ idOperateur: 1 }]),
};

registerLocaleData(localeFr);

describe('Dashboard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: AchatApi, useValue: apiMock },
        { provide: LOCALE_ID, useValue: 'fr-FR' },
      ],
    }).compileComponents();
  });

  it('shows one counter per module, cancelled factures excluded', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const counters = Array.from(el.querySelectorAll('.counter')).map(
      (c) => `${c.querySelector('.label')?.textContent?.trim()}=${c.querySelector('.value')?.textContent?.trim()}`,
    );
    expect(counters.length).toBe(6);
    expect(counters).toContain('Produits=2');
    expect(counters).toContain('Factures actives=1');
  });

  it('draws one stock bar per stock and flags the ones under their minimum', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.bar-row').length).toBe(2);
    expect(el.querySelectorAll('.fill.low').length).toBe(1);
    expect(el.querySelector('.hint')?.textContent).toContain('1 stock(s) sous le minimum');
  });

  it('summarises factures: billed (active, net of discount), collected and outstanding', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    const kpis = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.kpi')).map((k) => k.textContent);
    expect(kpis[0]).toContain('900,000 DT');
    expect(kpis[1]).toContain('400,000 DT');
    expect(kpis[2]).toContain('500,000 DT');
  });
});

describe('Dashboard helpers', () => {
  it('scales stock bars to the largest quantity or minimum', () => {
    const bars = stockBars([
      { idStock: 1, libelleStock: 'A', qte: 25, qteMin: 50 },
      { idStock: 2, libelleStock: 'B', qte: 100, qteMin: 10 },
    ]);
    expect(bars[0]).toMatchObject({ width: 25, min: 50, low: true });
    expect(bars[1]).toMatchObject({ width: 100, min: 10, low: false });
    expect(stockBars([])).toEqual([]);
  });

  it('treats non-finite indicator values (no factures -> NaN) as undefined', () => {
    expect(finiteOrNull(75.5)).toBe(75.5);
    expect(finiteOrNull('NaN')).toBeNull();
    expect(finiteOrNull('Infinity')).toBeNull();
    expect(finiteOrNull(null)).toBe(0);
  });
});
