import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { finalize, switchMap } from 'rxjs';
import { AchatApi } from '../../core/achat-api';
import { Facture } from '../../core/models';
import { Notifier } from '../../core/notifier';
import { PageHeader } from '../../shared/page-header';
import { FieldDef } from '../../shared/entity-form-dialog';
import { confirmAction, matches, openForm } from '../../shared/crud';

const FACTURE_FIELDS: FieldDef[] = [
  { key: 'montantFacture', label: 'Montant (DT)', type: 'number', required: true, min: 0 },
  { key: 'montantRemise', label: 'Remise (DT)', type: 'number', required: true, min: 0 },
  { key: 'dateCreationFacture', label: 'Date de la facture', type: 'date', required: true },
];

@Component({
  selector: 'app-factures',
  imports: [
    PageHeader,
    DatePipe,
    DecimalPipe,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="page">
      <app-page-header icon="receipt_long" title="Factures" subtitle="Factures fournisseurs, opÃ©rateurs et annulations" [count]="rows().length">
        <mat-form-field class="filter" appearance="outline" subscriptSizing="dynamic">
          <mat-label>Rechercher</mat-label>
          <input matInput (input)="filter.set($any($event.target).value)" placeholder="n° ou montant" />
        </mat-form-field>
        <button mat-flat-button (click)="add()"><mat-icon>add</mat-icon> Nouvelle facture</button>
      </app-page-header>

      <div class="table-wrap">
        @if (loading()) {
          <mat-progress-bar mode="indeterminate" />
        }
        <table mat-table [dataSource]="filtered()">
          <ng-container matColumnDef="idFacture">
            <th mat-header-cell *matHeaderCellDef>N°</th>
            <td mat-cell *matCellDef="let f">#{{ f.idFacture }}</td>
          </ng-container>
          <ng-container matColumnDef="montantFacture">
            <th mat-header-cell *matHeaderCellDef>Montant</th>
            <td mat-cell *matCellDef="let f">{{ f.montantFacture | number: '1.3-3' }} DT</td>
          </ng-container>
          <ng-container matColumnDef="montantRemise">
            <th mat-header-cell *matHeaderCellDef>Remise</th>
            <td mat-cell *matCellDef="let f">{{ f.montantRemise | number: '1.3-3' }} DT</td>
          </ng-container>
          <ng-container matColumnDef="dateCreationFacture">
            <th mat-header-cell *matHeaderCellDef>Date</th>
            <td mat-cell *matCellDef="let f">{{ f.dateCreationFacture | date: 'dd/MM/yyyy' }}</td>
          </ng-container>
          <ng-container matColumnDef="statut">
            <th mat-header-cell *matHeaderCellDef>Statut</th>
            <td mat-cell *matCellDef="let f">
              @if (f.archivee) {
                <span class="badge warn">Annulée</span>
              } @else {
                <span class="badge ok">Active</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let f" class="actions-cell">
              <button mat-icon-button matTooltip="Affecter un opérateur" (click)="assignOperateur(f)">
                <mat-icon>person_add</mat-icon>
              </button>
              <button mat-icon-button matTooltip="Annuler la facture" [disabled]="f.archivee" (click)="cancel(f)">
                <mat-icon>block</mat-icon>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
        @if (!loading() && filtered().length === 0) {
          <div class="empty"><mat-icon>receipt_long</mat-icon><p>Aucune facture</p></div>
        }
      </div>
    </div>
  `,
})
export class Factures {
  private readonly api = inject(AchatApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);

  protected readonly columns = ['idFacture', 'montantFacture', 'montantRemise', 'dateCreationFacture', 'statut', 'actions'];
  protected readonly rows = signal<Facture[]>([]);
  protected readonly loading = signal(false);
  protected readonly filter = signal('');
  protected readonly filtered = computed(() =>
    this.rows().filter((f) => matches(this.filter(), `#${f.idFacture}`, f.idFacture, f.montantFacture)),
  );

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api
      .factures()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (rows) => this.rows.set(rows),
        error: (err) => this.notifier.error('Chargement des factures', err),
      });
  }

  add(): void {
    openForm(this.dialog, { title: 'Nouvelle facture', fields: FACTURE_FIELDS, value: { montantRemise: 0 } })
      .pipe(
        switchMap((value) =>
          this.api.addFacture({
            ...(value as unknown as Facture),
            dateDerniereModificationFacture: value['dateCreationFacture'] as string,
            archivee: false,
          }),
        ),
      )
      .subscribe({
        next: () => this.done('Facture ajoutée'),
        error: (err) => this.notifier.error('Ajout de la facture', err),
      });
  }

  /** The backend archives the facture (archivee = true): it stays visible as "Annulée". */
  cancel(f: Facture): void {
    confirmAction(this.dialog, {
      title: 'Annuler la facture',
      message: `Annuler la facture #${f.idFacture} ? Elle restera visible avec le statut « Annulée ».`,
      confirmLabel: 'Annuler la facture',
    })
      .pipe(switchMap(() => this.api.cancelFacture(f.idFacture!)))
      .subscribe({
        next: () => this.done(`Facture #${f.idFacture} annulée`),
        error: (err) => this.notifier.error('Annulation de la facture', err),
      });
  }

  assignOperateur(f: Facture): void {
    this.api
      .operateurs()
      .pipe(
        switchMap((operateurs) =>
          openForm(this.dialog, {
            title: `Affecter un opérateur à la facture #${f.idFacture}`,
            submitLabel: 'Affecter',
            fields: [
              {
                key: 'idOperateur',
                label: 'Opérateur',
                type: 'select',
                required: true,
                options: operateurs.map((o) => ({ value: o.idOperateur, label: `${o.prenom} ${o.nom}` })),
                hint: operateurs.length ? undefined : "Aucun opérateur : créez-en un dans l'écran Opérateurs",
              },
            ],
          }),
        ),
        switchMap((value) => this.api.assignOperateurToFacture(value['idOperateur'] as number, f.idFacture!)),
      )
      .subscribe({
        next: () => this.done(`Opérateur affecté à la facture #${f.idFacture}`),
        error: (err) => this.notifier.error("Affectation de l'opérateur", err),
      });
  }

  private done(message: string): void {
    this.notifier.success(message);
    this.load();
  }
}
