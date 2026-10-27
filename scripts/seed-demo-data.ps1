<#
.SYNOPSIS
  Fills the achat database with demo data through the REST API (for presentations).

.DESCRIPTION
  Uses only the public endpoints (the same ones as the Angular UI), so the application needs no change.
  Creates categories, stocks (two below their minimum), produits assigned to stocks, secteurs, fournisseurs
  with their details and secteurs, operateurs, factures (one cancelled, operateurs assigned) and reglements.
  Limits of the API: a produit cannot be linked to a categorie, nor a facture to a fournisseur.
  Skips a database that already contains produits, unless -Force is given.

.EXAMPLE
  .\scripts\seed-demo-data.ps1                                   # local frontend (docker, port 8090)
  .\scripts\seed-demo-data.ps1 -BaseUrl http://44.211.89.149:30001  # EKS, through the frontend's nginx
  .\scripts\seed-demo-data.ps1 -BaseUrl http://localhost:8089 -Force  # backend directly, even if not empty
#>
param(
    [string]$BaseUrl = 'http://localhost:8090',
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$api = "$($BaseUrl.TrimEnd('/'))/SpringMVC"

function Send([string]$Method, [string]$Path, $Body = $null) {
    $params = @{ Method = $Method; Uri = "$api/$Path" }
    if ($null -ne $Body) {
        # UTF-8 bytes: keeps the accents (Windows PowerShell would otherwise send ISO-8859-1)
        $params.Body = [Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Compress))
        $params.ContentType = 'application/json; charset=utf-8'
    }
    Invoke-RestMethod @params
}

function Day([int]$daysAgo) { (Get-Date).AddDays(-$daysAgo).ToString('yyyy-MM-dd') }

# Windows PowerShell returns a JSON array as one pipeline object (and an empty array as an empty value):
# enumerate it explicitly and count real items only
function Count([string]$Path) {
    $items = Send GET $Path
    @(@($items) | Where-Object { $null -ne $_ -and $_ -ne '' }).Count
}

$existing = Count 'produit/retrieve-all-produits'
if ($existing -gt 0 -and -not $Force) {
    Write-Host "The database already contains $existing produit(s): nothing done (use -Force to add the demo data anyway)."
    exit 0
}
Write-Host "Seeding demo data through $api ..."

# ---- Categories -----------------------------------------------------------------------------------
foreach ($c in @(
        @{ codeCategorie = 'INFO'; libelleCategorie = 'Informatique' },
        @{ codeCategorie = 'BUR';  libelleCategorie = 'Bureautique' },
        @{ codeCategorie = 'MOB';  libelleCategorie = 'Mobilier' },
        @{ codeCategorie = 'CONS'; libelleCategorie = 'Consommables' })) {
    Send POST 'categorieProduit/add-categorieProduit' $c | Out-Null
}

# ---- Stocks (two below their minimum, for the dashboard alerts) ------------------------------------
$stocks = @{}
foreach ($s in @(
        @{ key = 'tunis';   libelleStock = 'Dépôt central Tunis'; qte = 120; qteMin = 30 },
        @{ key = 'sfax';    libelleStock = 'Magasin Sfax';        qte = 45;  qteMin = 20 },
        @{ key = 'sousse';  libelleStock = 'Réserve Sousse';      qte = 8;   qteMin = 15 },
        @{ key = 'bizerte'; libelleStock = 'Entrepôt Bizerte';    qte = 5;   qteMin = 10 })) {
    $created = Send POST 'stock/add-stock' @{ libelleStock = $s.libelleStock; qte = $s.qte; qteMin = $s.qteMin }
    $stocks[$s.key] = $created.idStock
}

# ---- Produits, each assigned to a stock ------------------------------------------------------------
foreach ($p in @(
        @{ code = 'P-1001'; libelle = 'Ordinateur portable 15"'; prix = 2450.0; stock = 'tunis';   age = 210 },
        @{ code = 'P-1002'; libelle = 'Écran 27 pouces';         prix = 890.5;  stock = 'tunis';   age = 180 },
        @{ code = 'P-1003'; libelle = 'Clavier mécanique';       prix = 185.0;  stock = 'sfax';    age = 150 },
        @{ code = 'P-1004'; libelle = 'Souris sans fil';         prix = 59.9;   stock = 'sfax';    age = 150 },
        @{ code = 'P-1005'; libelle = 'Imprimante laser';        prix = 1320.0; stock = 'tunis';   age = 120 },
        @{ code = 'P-1006'; libelle = 'Ramette papier A4';       prix = 14.5;   stock = 'bizerte'; age = 90 },
        @{ code = 'P-1007'; libelle = 'Toner noir';              prix = 210.0;  stock = 'bizerte'; age = 60 },
        @{ code = 'P-1008'; libelle = 'Chaise ergonomique';      prix = 640.0;  stock = 'sousse';  age = 45 },
        @{ code = 'P-1009'; libelle = 'Bureau assis-debout';     prix = 1150.0; stock = 'sousse';  age = 30 })) {
    $created = Send POST 'produit/add-produit' @{
        codeProduit = $p.code; libelleProduit = $p.libelle; prix = $p.prix
        dateCreation = (Day $p.age); dateDerniereModification = (Day ([Math]::Max(1, $p.age - 20)))
    }
    Send PUT "produit/assignProduitToStock/$($created.idProduit)/$($stocks[$p.stock])" | Out-Null
}

# ---- Secteurs d'activite ---------------------------------------------------------------------------
$secteurs = @{}
foreach ($s in @(
        @{ key = 'it';  codeSecteurActivite = 'IT';  libelleSecteurActivite = 'Informatique et télécoms' },
        @{ key = 'ind'; codeSecteurActivite = 'IND'; libelleSecteurActivite = 'Industrie' },
        @{ key = 'srv'; codeSecteurActivite = 'SRV'; libelleSecteurActivite = 'Services' })) {
    $created = Send POST 'secteurActivite/add-secteurActivite' @{ codeSecteurActivite = $s.codeSecteurActivite; libelleSecteurActivite = $s.libelleSecteurActivite }
    $secteurs[$s.key] = $created.idSecteurActivite
}

# ---- Fournisseurs with details and secteurs ----------------------------------------------------------
foreach ($f in @(
        @{ code = 'F-001'; libelle = 'TechnoPlus';  cat = 'CONVENTIONNE'; email = 'contact@technoplus.tn'; adresse = 'Tunis';   mat = '1234567/A/M/000'; sect = @('it') },
        @{ code = 'F-002'; libelle = 'BureauPro';   cat = 'ORDINAIRE';    email = 'ventes@bureaupro.tn';   adresse = 'Sfax';    mat = '2345678/B/M/000'; sect = @('srv') },
        @{ code = 'F-003'; libelle = 'MobiDesign';  cat = 'CONVENTIONNE'; email = 'info@mobidesign.tn';    adresse = 'Sousse';  mat = '3456789/C/M/000'; sect = @('ind') },
        @{ code = 'F-004'; libelle = 'PaperTrade';  cat = 'ORDINAIRE';    email = 'commandes@papertrade.tn'; adresse = 'Bizerte'; mat = '4567890/D/M/000'; sect = @('srv', 'ind') })) {
    $created = Send POST 'fournisseur/add-fournisseur' @{
        code = $f.code; libelle = $f.libelle; categorieFournisseur = $f.cat
        email = $f.email; adresse = $f.adresse; matricule = $f.mat
    }
    foreach ($s in $f.sect) {
        Send PUT "fournisseur/assignSecteurActiviteToFournisseur/$($secteurs[$s])/$($created.idFournisseur)" | Out-Null
    }
}

# ---- Operateurs ----------------------------------------------------------------------------------------
$operateurs = @()
foreach ($o in @(
        @{ nom = 'Ben Ali';  prenom = 'Sami' },
        @{ nom = 'Trabelsi'; prenom = 'Ines' },
        @{ nom = 'Gharbi';   prenom = 'Youssef' })) {
    $created = Send POST 'operateur/add-operateur' @{ nom = $o.nom; prenom = $o.prenom; password = 'demo-password' }
    $operateurs += $created.idOperateur
}

# ---- Factures (one cancelled), each assigned to an operateur, and their reglements -------------------
$factures = @(
    @{ montant = 4900.0; remise = 0.0;   age = 170; op = 0; reglements = @(@{ paye = 4900.0; reste = 0.0;    age = 150; payee = $true }) },
    @{ montant = 1781.0; remise = 89.0;  age = 140; op = 0; reglements = @(@{ paye = 1000.0; reste = 692.0;  age = 120; payee = $false }) },
    @{ montant = 2640.0; remise = 132.0; age = 100; op = 1; reglements = @(@{ paye = 2508.0; reste = 0.0;    age = 80;  payee = $true }) },
    @{ montant = 870.0;  remise = 0.0;   age = 60;  op = 1; reglements = @(@{ paye = 400.0;  reste = 470.0;  age = 40;  payee = $false }) },
    @{ montant = 3450.0; remise = 172.5; age = 25;  op = 2; reglements = @() },
    @{ montant = 320.0;  remise = 0.0;   age = 15;  op = 2; reglements = @(); cancel = $true })
foreach ($f in $factures) {
    $created = Send POST 'facture/add-facture' @{
        montantFacture = $f.montant; montantRemise = $f.remise
        dateCreationFacture = (Day $f.age); dateDerniereModificationFacture = (Day $f.age); archivee = $false
    }
    Send PUT "facture/assignOperateurToFacture/$($operateurs[$f.op])/$($created.idFacture)" | Out-Null
    foreach ($r in $f.reglements) {
        Send POST 'reglement/add-reglement' @{
            montantPaye = $r.paye; montantRestant = $r.reste; payee = $r.payee
            dateReglement = (Day $r.age); factureId = $created.idFacture
        } | Out-Null
    }
    if ($f.cancel) {
        Send PUT "facture/cancel-facture/$($created.idFacture)" | Out-Null
    }
}

Write-Host ("Done: {0} categories, {1} stocks, {2} produits, {3} secteurs, {4} fournisseurs, {5} operateurs, {6} factures, {7} reglements." -f
    (Count 'categorieProduit/retrieve-all-categorieProduit'),
    (Count 'stock/retrieve-all-stocks'),
    (Count 'produit/retrieve-all-produits'),
    (Count 'secteurActivite/retrieve-all-secteurActivite'),
    (Count 'fournisseur/retrieve-all-fournisseurs'),
    (Count 'operateur/retrieve-all-operateurs'),
    (Count 'facture/retrieve-all-factures'),
    (Count 'reglement/retrieve-all-reglements'))
