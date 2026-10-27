import { MatDialog } from '@angular/material/dialog';
import { Observable, filter } from 'rxjs';
import { ConfirmData, ConfirmDialog } from './confirm-dialog';
import { EntityFormData, EntityFormDialog } from './entity-form-dialog';

/** Opens the generic form; emits the submitted values only (nothing when cancelled). */
export function openForm(dialog: MatDialog, data: EntityFormData): Observable<Record<string, unknown>> {
  return dialog
    .open<EntityFormDialog, EntityFormData, Record<string, unknown>>(EntityFormDialog, { data, autoFocus: 'first-tabbable' })
    .afterClosed()
    .pipe(filter((value): value is Record<string, unknown> => !!value));
}

/** Asks for confirmation; emits only when the user confirms. */
export function confirmAction(dialog: MatDialog, data: ConfirmData): Observable<boolean> {
  return dialog
    .open<ConfirmDialog, ConfirmData, boolean>(ConfirmDialog, { data })
    .afterClosed()
    .pipe(filter((confirmed): confirmed is boolean => confirmed === true));
}

/** Case-insensitive "contains" filter over the given text fields. */
export function matches(filterText: string, ...values: unknown[]): boolean {
  const needle = filterText.trim().toLowerCase();
  return !needle || values.some((v) => String(v ?? '').toLowerCase().includes(needle));
}
