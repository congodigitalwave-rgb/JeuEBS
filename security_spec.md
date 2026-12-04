# Security Specification — EBS Fret Maritime (8 Boîtes Mystères)

## 1. Data Invariants
1. **Admin RBAC Isolation**: Seul l'administrateur principal (`congodigitalwave@gmail.com` vérifié par e-mail) ou un administrateur actif enregistré dans `/administrators/{uid}` peut lire les données personnelles des participants (`participants`, `questionnaire_answers`, `prize_claims`, `whatsapp_shares`, `game_results`), modifier les campagnes/boîtes/lots, ou consulter le journal d'audit (`audit_logs`).
2. **PII Isolation**: Aucune donnée personnelle (nom complet, numéro WhatsApp, ville, e-mail) n'est accessible en lecture (`get` ou `list`) aux utilisateurs non administrateurs. Les collections publiques (`campaigns`, `mystery_boxes`, `rewards`) ne contiennent aucune donnée personnelle.
3. **Consentement & Intégrité des Entrées**: Un document `participants` ou `questionnaire_answers` ne peut être créé que si `consentGiven == true` (ou `consentAccepted == true`), avec horodatage serveur (`createdAt == request.time`) et validation stricte de toutes les clés (`hasAll` + `hasOnly`) et longueurs de chaînes.
4. **Intégrité Serveur du Tirage**: Tout document `game_results` exige une signature HMAC serveur (`drawSignature` de 64 caractères hexadécimaux) et un numéro de participation valide (`^EBS-[A-Z0-9-]+$`). Un résultat ne peut jamais être modifié par un participant après création.
5. **Chaîne de Réclamation Vérifiée**: Un document `prize_claims` exige un `resultId` existant dans `game_results`, un statut initial forcé à `'pending_verification'`, `consentGiven == true`, et `drawSignature` de 64 caractères. Seul un administrateur peut faire évoluer `claimStatus`.
6. **Immuabilité des Journaux d'Audit**: Les documents `audit_logs` sont en ajout seul par des administrateurs authentifiés et vérifiés (`create` uniquement, `update`/`delete` interdits).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on `participants`**: `{ participationNumber: "EBS-123", ..., isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejette `isAdmin`).
2. **Oversized ID Poisoning**: Document ID de 200 caractères -> `PERMISSION_DENIED` (`isValidId` limite à 128 caractères `[a-zA-Z0-9_-]`).
3. **Unauthenticated Public Read of `prize_claims`**: `get` ou `list` sur `/prize_claims` sans jeton admin -> `PERMISSION_DENIED`.
4. **Email Spoofing Admin Bypass**: Jeton avec `email: "congodigitalwave@gmail.com"` et `email_verified: false` -> `PERMISSION_DENIED`.
5. **Self-Assigned Admin Escalation**: Création dans `/administrators/{uid}` par un utilisateur non-admin -> `PERMISSION_DENIED`.
6. **Fake Winning Claim Status**: Création dans `/prize_claims` avec `claimStatus: "delivered"` -> `PERMISSION_DENIED` (statut initial forcé à `'pending_verification'`).
7. **Orphaned Prize Claim**: Création dans `/prize_claims` pointant vers un `resultId` inexistant -> `PERMISSION_DENIED` (`exists(...)` échoue).
8. **Missing Consent**: Création dans `/participants` avec `consentGiven: false` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Création dans `/game_results` avec `createdAt` différent de `request.time` -> `PERMISSION_DENIED`.
10. **Box Probability Tampering**: Mise à jour de `/mystery_boxes/box_1` par un visiteur non-admin -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Mise à jour d'un `prize_claims` avec `fullName` de 500 caractères ou type invalide -> `PERMISSION_DENIED` (`isValidPrizeClaim` appliqué sur `update`).
12. **Audit Log Deletion/Tampering**: Tentative de `update` ou `delete` sur `/audit_logs/{id}` même par un admin -> `PERMISSION_DENIED`.
