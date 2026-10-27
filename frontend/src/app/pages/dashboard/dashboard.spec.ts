import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNativeDateAdapter } from '@angular/material/core';
import { of } from 'rxjs';
import { AchatApi } from '../../core/achat-api';
import { Dashboard, finiteOrNull } from './dashboard';

const apiMock = {
  produits: () => of([{ idProduit: 1 }, { idProduit: 2 }]),
  stocks: () =>
    of([
      { idStock: 1, libelleStock: 'Depot A', qte: 3, qteMin: 10 },
      { idStock: 2, libelleStock: 'Depot B', qte: 50, qteMin: 10 },
    ]),
  fournisseurs: () => of([{ idFournisseur: 1 }]),
  factures: () => of([{ idFacture: 1, archivee: false }, { idFacture: 2, archivee: true }]),
  reglements: () => of([]),
  operateurs: () => of([{ idOperateur: 1 }]),
};

describe('Dashboard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), provideNativeDateAdapter(), { provide: AchatApi, useValue: apiMock }],
    }).compileComponents();
  });

  it('shows one counter per module (cancelled factures excluded) and the stocks under their minimum', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const counters = Array.from(el.querySelectorAll('.counter')).map(
      (c) => `${c.querySelector('.label')?.textContent?.trim()}=${c.querySelector('.value')?.textContent?.trim()}`,
    );
    expect(counters.length).toBe(6);
    expect(counters).toContain('Produits=2');
    expect(counters).toContain('Factures actives=1');

    const low = Array.from(el.querySelectorAll('.low')).map((l) => l.textContent);
    expect(low.length).toBe(1);
    expect(low[0]).toContain('Depot A');
  });

  it('treats non-finite indicator values (no factures -> NaN) as undefined', () => {
    expect(finiteOrNull(75.5)).toBe(75.5);
    expect(finiteOrNull('NaN')).toBeNull();
    expect(finiteOrNull('Infinity')).toBeNull();
    expect(finiteOrNull(null)).toBe(0);
  });
});
