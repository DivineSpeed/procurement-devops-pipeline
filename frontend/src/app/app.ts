import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatSidenavModule, MatListModule, MatIconModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly nav: NavItem[] = [
    { path: '/tableau-de-bord', label: 'Tableau de bord', icon: 'dashboard' },
    { path: '/produits', label: 'Produits', icon: 'inventory_2' },
    { path: '/stocks', label: 'Stocks', icon: 'warehouse' },
    { path: '/categories', label: 'Catégories', icon: 'category' },
    { path: '/fournisseurs', label: 'Fournisseurs', icon: 'local_shipping' },
    { path: '/secteurs', label: "Secteurs d'activité", icon: 'business' },
    { path: '/operateurs', label: 'Opérateurs', icon: 'badge' },
    { path: '/factures', label: 'Factures', icon: 'receipt_long' },
    { path: '/reglements', label: 'Règlements', icon: 'payments' },
  ];
}
