import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Page title block: icon badge, title, subtitle, optional item count; actions are projected on the right. */
@Component({
  selector: 'app-page-header',
  imports: [MatIconModule],
  template: `
    <div class="badge-icon"><mat-icon>{{ icon() }}</mat-icon></div>
    <div class="titles">
      <h1>
        {{ title() }}
        @if (count() !== null) {
          <span class="count">{{ count() }}</span>
        }
      </h1>
      @if (subtitle()) {
        <p>{{ subtitle() }}</p>
      }
    </div>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      margin-bottom: 20px;
    }
    .badge-icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
    }
    .titles {
      flex: 1 1 auto;
      h1 {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0;
        font: var(--mat-sys-headline-small);
      }
      p {
        margin: 2px 0 0;
        color: var(--mat-sys-on-surface-variant);
        font: var(--mat-sys-body-medium);
      }
    }
    .count {
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-large);
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
  `,
})
export class PageHeader {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly count = input<number | null>(null);
}
