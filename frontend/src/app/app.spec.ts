import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App shell', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('creates the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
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
});
