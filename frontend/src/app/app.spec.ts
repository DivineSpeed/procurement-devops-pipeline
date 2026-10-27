import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { of } from 'rxjs';
import { App } from './app';
import { ApiStatus, ApiState } from './core/api-status';

describe('App shell', () => {
  const state = signal<ApiState>('up');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: ApiStatus, useValue: { state, start: () => undefined } },
        // jsdom has no matchMedia: desktop layout
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false, breakpoints: {} }) } },
      ],
    }).compileComponents();
  });

  it('renders the toolbar and one navigation link per module', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('Achat');
    // Title span only: the link text also contains the icon's ligature name
    const links = Array.from(el.querySelectorAll('a[mat-list-item] [matListItemTitle]')).map((t) => t.textContent?.trim());
    expect(links.length).toBe(9);
    expect(links).toContain('Produits');
    expect(links).toContain('Règlements');
  });

  it('shows the API status chip', async () => {
    const fixture = TestBed.createComponent(App);
    state.set('up');
    await fixture.whenStable();
    const chip = (fixture.nativeElement as HTMLElement).querySelector('.api-chip') as HTMLElement;
    expect(chip.classList).toContain('up');
    expect(chip.textContent).toContain('API disponible');

    state.set('down');
    await fixture.whenStable();
    expect(chip.classList).toContain('down');
    expect(chip.textContent).toContain('API indisponible');
  });
});
