import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppTitleStrategy } from './app-title-strategy';
import { ApiStatus } from './api-status';

@Component({ template: '' })
class Blank {}

describe('AppTitleStrategy', () => {
  it('suffixes every page title with the app name', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'produits', title: 'Produits', component: Blank },
          { path: 'sans-titre', component: Blank },
        ]),
        { provide: TitleStrategy, useClass: AppTitleStrategy },
      ],
    });
    const router = TestBed.inject(Router);
    const title = TestBed.inject(Title);

    await router.navigateByUrl('/produits');
    expect(title.getTitle()).toBe('Produits · Achat');

    await router.navigateByUrl('/sans-titre');
    expect(title.getTitle()).toBe('Achat — Gestion des achats');
  });
});

describe('ApiStatus', () => {
  let http: HttpTestingController;
  let status: ApiStatus;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    status = TestBed.inject(ApiStatus);
  });

  const nextTick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('is "up" when the backend readiness is UP', async () => {
    expect(status.state()).toBe('unknown');
    status.start();
    await nextTick();
    http.expectOne('/SpringMVC/actuator/health/readiness').flush({ status: 'UP' });
    expect(status.state()).toBe('up');
  });

  it('is "down" when the backend is unreachable or not ready', async () => {
    status.start();
    await nextTick();
    http.expectOne('/SpringMVC/actuator/health/readiness').flush({ status: 'DOWN' }, { status: 503, statusText: 'Service Unavailable' });
    expect(status.state()).toBe('down');
  });
});
