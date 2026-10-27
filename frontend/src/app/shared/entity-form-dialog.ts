import { Component, inject } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatButtonModule } from '@angular/material/button';
import { fromApiDate, toApiDate } from './dates';

export type FieldType = 'text' | 'email' | 'number' | 'date' | 'select' | 'password' | 'checkbox';

export interface FieldOption {
  value: unknown;
  label: string;
}

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  min?: number;
  options?: FieldOption[];
  hint?: string;
}

export interface EntityFormData {
  title: string;
  fields: FieldDef[];
  /** Initial values (edit mode); dates may be ISO strings from the API. */
  value?: Record<string, unknown>;
  submitLabel?: string;
}

/** Generic add/edit dialog: builds a reactive form from field definitions and returns the API-ready values. */
@Component({
  selector: 'app-entity-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content class="fields">
        @for (field of data.fields; track field.key) {
          @switch (field.type) {
            @case ('checkbox') {
              <mat-checkbox [formControlName]="field.key">{{ field.label }}</mat-checkbox>
            }
            @case ('select') {
              <mat-form-field appearance="outline">
                <mat-label>{{ field.label }}</mat-label>
                <mat-select [formControlName]="field.key">
                  @for (opt of field.options ?? []; track opt.value) {
                    <mat-option [value]="opt.value">{{ opt.label }}</mat-option>
                  }
                </mat-select>
                @if (field.hint) { <mat-hint>{{ field.hint }}</mat-hint> }
                <mat-error>{{ errorText(field) }}</mat-error>
              </mat-form-field>
            }
            @case ('date') {
              <mat-form-field appearance="outline">
                <mat-label>{{ field.label }}</mat-label>
                <input matInput [matDatepicker]="picker" [formControlName]="field.key" />
                <mat-datepicker-toggle matIconSuffix [for]="picker" />
                <mat-datepicker #picker />
                <mat-error>{{ errorText(field) }}</mat-error>
              </mat-form-field>
            }
            @default {
              <mat-form-field appearance="outline">
                <mat-label>{{ field.label }}</mat-label>
                <input matInput [type]="field.type" [formControlName]="field.key" [attr.min]="field.min ?? null" />
                @if (field.hint) { <mat-hint>{{ field.hint }}</mat-hint> }
                <mat-error>{{ errorText(field) }}</mat-error>
              </mat-form-field>
            }
          }
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid">{{ data.submitLabel ?? 'Enregistrer' }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: min(420px, 80vw);
      padding-top: 8px;
    }
  `,
})
export class EntityFormDialog {
  protected readonly data = inject<EntityFormData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<EntityFormDialog, Record<string, unknown>>);
  protected readonly form = buildForm(this.data.fields, this.data.value ?? {});

  protected errorText(field: FieldDef): string {
    const control = this.form.get(field.key);
    if (control?.hasError('required')) {
      return 'Champ obligatoire';
    }
    if (control?.hasError('min')) {
      return `Valeur minimale : ${field.min}`;
    }
    if (control?.hasError('email')) {
      return 'Adresse e-mail invalide';
    }
    return '';
  }

  protected submit(): void {
    if (this.form.valid) {
      this.dialogRef.close(formValues(this.data.fields, this.form));
    }
  }
}

/** One control per field, with its validators and initial value (dates converted for the datepicker). */
export function buildForm(fields: FieldDef[], value: Record<string, unknown>): FormGroup<Record<string, AbstractControl>> {
  const controls: Record<string, AbstractControl> = {};
  for (const field of fields) {
    const validators: ValidatorFn[] = [];
    if (field.required) {
      validators.push(field.type === 'checkbox' ? Validators.requiredTrue : Validators.required);
    }
    if (field.min !== undefined) {
      validators.push(Validators.min(field.min));
    }
    if (field.type === 'email') {
      validators.push(Validators.email);
    }
    let initial = value[field.key] ?? (field.type === 'checkbox' ? false : null);
    if (field.type === 'date') {
      initial = fromApiDate(initial as string | null);
    }
    controls[field.key] = new FormControl(initial, validators);
  }
  return new FormGroup(controls);
}

/** Form values ready for the API: dates as yyyy-MM-dd, empty strings as null. */
export function formValues(fields: FieldDef[], form: FormGroup): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = form.get(field.key)?.value;
    if (field.type === 'date') {
      result[field.key] = toApiDate(raw as Date | null);
    } else if (raw === '') {
      result[field.key] = null;
    } else {
      result[field.key] = raw;
    }
  }
  return result;
}
