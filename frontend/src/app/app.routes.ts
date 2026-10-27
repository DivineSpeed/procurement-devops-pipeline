import { Routes } from '@angular/router';

// Each page is lazy-loaded: the initial bundle only contains the shell
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
  {
    path: 'tableau-de-bord',
    title: 'Tableau de bord',
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'produits',
    title: 'Produits',
    loadComponent: () => import('./pages/produits/produits').then((m) => m.Produits),
  },
  {
    path: 'stocks',
    title: 'Stocks',
    loadComponent: () => import('./pages/stocks/stocks').then((m) => m.Stocks),
  },
  {
    path: 'categories',
    title: 'Catégories de produits',
    loadComponent: () => import('./pages/categories/categories').then((m) => m.Categories),
  },
  {
    path: 'fournisseurs',
    title: 'Fournisseurs',
    loadComponent: () => import('./pages/fournisseurs/fournisseurs').then((m) => m.Fournisseurs),
  },
  {
    path: 'secteurs',
    title: "Secteurs d'activité",
    loadComponent: () => import('./pages/secteurs/secteurs').then((m) => m.Secteurs),
  },
  {
    path: 'operateurs',
    title: 'Opérateurs',
    loadComponent: () => import('./pages/operateurs/operateurs').then((m) => m.Operateurs),
  },
  {
    path: 'factures',
    title: 'Factures',
    loadComponent: () => import('./pages/factures/factures').then((m) => m.Factures),
  },
  {
    path: 'reglements',
    title: 'Règlements',
    loadComponent: () => import('./pages/reglements/reglements').then((m) => m.Reglements),
  },
  { path: '**', redirectTo: 'tableau-de-bord' },
];
