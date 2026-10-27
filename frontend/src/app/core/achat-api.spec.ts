import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AchatApi } from './achat-api';
import { Produit } from './models';

describe('AchatApi', () => {
  let api: AchatApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AchatApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists produits from the Spring Boot context path', () => {
    const rows: Produit[] = [{ idProduit: 1, codeProduit: 'P1', libelleProduit: 'Ecran', prix: 300 }];
    let received: Produit[] = [];
    api.produits().subscribe((r) => (received = r));

    const req = http.expectOne('/SpringMVC/produit/retrieve-all-produits');
    expect(req.request.method).toBe('GET');
    req.flush(rows);
    expect(received).toEqual(rows);
  });

  it('creates, updates and deletes a produit with the right verbs', () => {
    const p: Produit = { idProduit: 7, codeProduit: 'P7', libelleProduit: 'Clavier', prix: 80 };

    api.addProduit(p).subscribe();
    const add = http.expectOne('/SpringMVC/produit/add-produit');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual(p);
    add.flush(p);

    api.updateProduit(p).subscribe();
    const update = http.expectOne('/SpringMVC/produit/modify-produit');
    expect(update.request.method).toBe('PUT');
    update.flush(p);

    api.deleteProduit(7).subscribe();
    const del = http.expectOne('/SpringMVC/produit/remove-produit/7');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });

  it('assigns a produit to a stock with ids in the path', () => {
    api.assignProduitToStock(3, 5).subscribe();
    const req = http.expectOne('/SpringMVC/produit/assignProduitToStock/3/5');
    expect(req.request.method).toBe('PUT');
    req.flush(null);
  });

  it('sends date ranges as path segments for the indicators', () => {
    api.chiffreAffaire('2026-01-01', '2026-12-31').subscribe();
    http.expectOne('/SpringMVC/reglement/getChiffreAffaireEntreDeuxDate/2026-01-01/2026-12-31').flush(1200);

    api.pourcentageRecouvrement('2026-01-01', '2026-12-31').subscribe();
    http.expectOne('/SpringMVC/facture/pourcentageRecouvrement/2026-01-01/2026-12-31').flush(75);
  });
});
