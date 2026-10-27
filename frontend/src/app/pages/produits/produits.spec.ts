import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AchatApi } from '../../core/achat-api';
import { Produit } from '../../core/models';
import { Produits } from './produits';

const ROWS: Produit[] = [
  { idProduit: 1, codeProduit: 'P1', libelleProduit: 'Ecran 27 pouces', prix: 350, dateCreation: '2026-10-27' },
  { idProduit: 2, codeProduit: 'P2', libelleProduit: 'Clavier', prix: 80 },
];

registerLocaleData(localeFr);

describe('Produits page', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Produits],
      providers: [
        { provide: AchatApi, useValue: { produits: () => of(ROWS) } },
        { provide: LOCALE_ID, useValue: 'fr-FR' },
      ],
    }).compileComponents();
  });

  it('loads and renders one table row per produit', async () => {
    const fixture = TestBed.createComponent(Produits);
    await fixture.whenStable();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tr.mat-mdc-row');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Ecran 27 pouces');
    expect(rows[0].textContent).toContain('350,000 DT');
  });

  it('filters rows with the search box', async () => {
    const fixture = TestBed.createComponent(Produits);
    await fixture.whenStable();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    input.value = 'clav';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tr.mat-mdc-row');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Clavier');
  });
});
