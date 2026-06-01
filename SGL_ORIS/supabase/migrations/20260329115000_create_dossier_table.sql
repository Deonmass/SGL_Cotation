CREATE TABLE dossier (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    "Numero dossier" TEXT,
    "Numéro de grille" TEXT,
    "date ouverture" DATE,
    "Date début estimé des opérations" DATE,
    "date preadvise" DATE,
    ETA DATE,
    ATA DATE,
    "Scope of work" TEXT,
    "Mode de transport:" TEXT,
    "Type de transport maritime:" TEXT,
    "details cargo" TEXT,
    documentation TEXT,
    "Informations expéditeur" TEXT,
    "Informations destinataire" TEXT,
    "Information du fournisseur" TEXT,
    "Planning et coordination" TEXT
);
