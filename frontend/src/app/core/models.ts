// Mirrors of the backend DTOs (tn.esprit.rh.achat.dto). Dates travel as ISO strings.

export interface Produit {
  idProduit?: number;
  codeProduit: string;
  libelleProduit: string;
  prix: number;
  dateCreation?: string | null;
  dateDerniereModification?: string | null;
}

export interface Stock {
  idStock?: number;
  libelleStock: string;
  qte: number;
  qteMin: number;
}

export interface CategorieProduit {
  idCategorieProduit?: number;
  codeCategorie: string;
  libelleCategorie: string;
}

export interface SecteurActivite {
  idSecteurActivite?: number;
  codeSecteurActivite: string;
  libelleSecteurActivite: string;
}

export type CategorieFournisseur = 'ORDINAIRE' | 'CONVENTIONNE';

export interface Fournisseur {
  idFournisseur?: number;
  code: string;
  libelle: string;
  categorieFournisseur: CategorieFournisseur;
  email?: string | null;
  adresse?: string | null;
  matricule?: string | null;
}

/** Response: the backend never returns the password. */
export interface Operateur {
  idOperateur?: number;
  nom: string;
  prenom: string;
}

/** Request: password required on creation, optional on update (kept when empty). */
export interface OperateurRequest extends Operateur {
  password?: string | null;
}

export interface Facture {
  idFacture?: number;
  montantRemise: number;
  montantFacture: number;
  dateCreationFacture?: string | null;
  dateDerniereModificationFacture?: string | null;
  archivee?: boolean | null;
}

export interface Reglement {
  idReglement?: number;
  montantPaye: number;
  montantRestant: number;
  payee?: boolean | null;
  dateReglement?: string | null;
  factureId?: number | null;
}
