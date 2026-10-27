import { FieldDef, buildForm, formValues } from './entity-form-dialog';
import { fromApiDate, toApiDate } from './dates';
import { matches } from './crud';

const FIELDS: FieldDef[] = [
  { key: 'code', label: 'Code', type: 'text', required: true },
  { key: 'prix', label: 'Prix', type: 'number', required: true, min: 0 },
  { key: 'email', label: 'E-mail', type: 'email' },
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'actif', label: 'Actif', type: 'checkbox' },
];

describe('Generic entity form', () => {
  it('is invalid until required fields are filled and min is respected', () => {
    const form = buildForm(FIELDS, {});
    expect(form.valid).toBe(false);

    form.patchValue({ code: 'P1', prix: -1 });
    expect(form.get('prix')?.hasError('min')).toBe(true);

    form.patchValue({ prix: 10 });
    expect(form.valid).toBe(true);
  });

  it('validates e-mail addresses', () => {
    const form = buildForm(FIELDS, { code: 'P1', prix: 1, email: 'not-an-email' });
    expect(form.get('email')?.hasError('email')).toBe(true);
  });

  it('pre-fills edit values and converts API dates for the datepicker', () => {
    const form = buildForm(FIELDS, { code: 'P1', prix: 5, date: '2026-10-27T00:00:00.000+00:00' });
    expect(form.get('code')?.value).toBe('P1');
    expect(form.get('date')?.value).toBeInstanceOf(Date);
    expect(form.get('actif')?.value).toBe(false);
  });

  it('returns API-ready values: local yyyy-MM-dd dates and null for empty strings', () => {
    const form = buildForm(FIELDS, {});
    form.patchValue({ code: 'P2', prix: 3, email: '', date: new Date(2026, 9, 27), actif: true });
    expect(formValues(FIELDS, form)).toEqual({ code: 'P2', prix: 3, email: null, date: '2026-10-27', actif: true });
  });
});

describe('Date helpers', () => {
  it('keeps the local calendar day (no UTC shift)', () => {
    expect(toApiDate(new Date(2026, 0, 1, 0, 0, 0))).toBe('2026-01-01');
    expect(toApiDate(null)).toBeNull();
    expect(toApiDate('not a date')).toBeNull();
  });

  it('parses API dates and rejects invalid ones', () => {
    expect(fromApiDate('2026-10-27')).toBeInstanceOf(Date);
    expect(fromApiDate('garbage')).toBeNull();
    expect(fromApiDate(null)).toBeNull();
  });
});

describe('matches()', () => {
  it('filters case-insensitively over several fields', () => {
    expect(matches('', 'anything')).toBe(true);
    expect(matches('ecr', 'P1', 'Ecran')).toBe(true);
    expect(matches('xyz', 'P1', 'Ecran')).toBe(false);
  });
});
