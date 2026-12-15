# Conversation — Markdown Editor Desktop App

## Contexte

Construction d'une application desktop d'édition Markdown avec Tauri 2 + Vue.js 3, depuis un fichier de spécification (`Markdown_Editor_Desktop.md`).

---

## 1. Plan de développement

**Demande :** Créer un plan de développement détaillé à partir de la spec.

**Résultat :** Plan en 16 tâches sauvegardé dans `docs/superpowers/plans/2026-05-19-markdown-editor-desktop.md`, couvrant :
- Scaffolding du projet Tauri 2 + Vue 3
- Stores Pinia (editor, settings)
- CSS Foundation avec système de thèmes light/dark
- Composants (EditorPane, PreviewPane, Toolbar, StatusBar)
- Parsing Markdown (marked.js + prism.js)
- Scroll synchronisé
- Opérations fichiers natives (Open/Save/SaveAs)
- Raccourcis clavier
- Personnalisation des polices
- Build & packaging cross-platform

---

## 2. Création du CLAUDE.md

**Demande :** Initialiser un fichier CLAUDE.md pour le projet.

**Résultat :** Fichier créé avec tech stack, commandes dev, architecture et conventions.

---

## 3. Implémentation complète

**Demande :** Implémenter toute l'application de manière autonome.

**Étapes :**
1. Installation de Rust (rustup, toolchain stable 1.95.0)
2. Création manuelle de la structure du projet (le scaffolding interactif ne fonctionnant pas en mode non-TTY)
3. Écriture de tous les fichiers sources : config, styles, stores, composables, composants Vue, backend Rust
4. Installation des dépendances npm
5. Génération des icônes placeholder (PNG, .icns, .ico)
6. Build et packaging réussi (.app + .dmg)

**Résultat :** Application fonctionnelle avec toutes les features de la spec.

---

## 4. Menu File natif

**Demande :** Ajouter les entrées Open/Save/SaveAs dans le menu File.

**Résultat :** Menu natif Rust avec File (New, Open, Save, Save As, Close Window) et Edit (Undo, Redo, Cut, Copy, Paste, Select All). Les événements menu sont transmis au frontend via `app.emit()` + `listen()`.

---

## 5. Scroll synchronisé — itérations

**Problème initial :** Le sync basé sur le ratio scrollTop ne correspondait pas ligne à ligne.

**Itération 1 :** Boucle de feedback — le target déclenchait un scroll retour. Fix : lock timeout de 50ms.

**Itération 2 :** Ajout de `min-height: 0` sur `.preview-wrapper` pour que le overflow-y fonctionne dans le flex container.

**Itération 3 :** Tentative de sync basé sur `data-source-line` injecté via le parser marked.js. Problèmes de calcul d'offsetTop.

**Itération 4 :** Utilisation de `getBoundingClientRect` au lieu de `offsetTop`. Problèmes de padding.

**Itération 5 :** Sync basé uniquement sur les headers. Problème : les `#` dans les blocs de code étaient comptés comme headers.

**Itération 6 :** Utilisation de `marked.lexer()` pour identifier les vrais headings — mapping garanti 1:1 avec le DOM.

**Itération 7 :** Extension à tous les blocs markdown (paragraphs, code, lists, etc.). Problème : les listes imbriquées cassaient le mapping.

**Solution finale :** 
- Basé sur la position du curseur (pas le scroll)
- Utilise `marked.lexer()` pour identifier les tokens de bloc
- Sélecteur CSS `.preview-content > *` pour ne matcher que les enfants directs
- Mapping 1:1 fiable entre tokens source et éléments DOM

---

## 6. Undo/Redo

**Problème :** Le binding réactif `:value` de Vue écrasait la pile undo native du textarea.

**Solution :** 
- Suppression du `:value` binding
- Synchronisation manuelle textarea → store sur `input`
- Utilisation de `document.execCommand('insertText')` pour les modifications programmatiques (Tab, boutons toolbar), ce qui préserve la pile undo native
- Le store ne re-set le textarea que pour les changements externes (Open, New)

---

## 7. Toolbar — mode toggle pour Bold/Italic

**Demande :** Les boutons Bold et Italic doivent fonctionner en on/off.

**Solution :** Fonction `toggleInlineFormat(marker)` qui :
1. Vérifie si la sélection est déjà entourée par les marqueurs → les retire
2. Vérifie si la sélection contient les marqueurs → les retire
3. Sinon → ajoute les marqueurs

---

## 8. Toolbar — nouveaux éléments

**Demande :** Ajouter tous les éléments markdown possibles à la toolbar.

**Ajouts :**
- Strikethrough (`~~`) — toggle
- Blockquote (`> `) — toggle préfixe de ligne
- Ordered list (`1. `) — toggle préfixe
- Task list (`- [ ] `) — toggle préfixe
- Image (`![](url)`) — insertion
- Code block (triple backticks) — insertion de bloc
- Horizontal rule (`---`) — insertion de bloc

**Fonctions ajoutées :** `insertLinePrefix(prefix)` avec toggle, `insertBlock(block)` pour les blocs multi-lignes.

---

## 9. Icône personnalisée

**Demande :** Intégration d'une icône custom.

**Format requis :** PNG carré 1024x1024 minimum.

**Processus :** L'utilisateur a fourni un PNG 1024x1024. Génération automatique de toutes les déclinaisons (32x32, 128x128, 128x128@2x, .icns, .ico) via `sips` et `iconutil`.

---

## 10. Drag & Drop

**Demande :** Le glisser-déposer depuis le Finder ne fonctionnait pas.

**Solution :**
- Activation de `dragDropEnabled: true` dans tauri.conf.json
- Écoute de l'événement `tauri://drag-drop` côté frontend
- Filtre sur extensions `.md`, `.markdown`, `.txt`
- Ajout de permissions fs avec scope `"**"` pour lire n'importe quel chemin
- Confirmation si modifications non sauvegardées

---

## 11. Push sur GitHub

**Demande :** Pousser le code sur GitHub.

**Résultat :** Repo créé : https://github.com/mpoignant/markdown-editor

---

## 12. README

**Demande :** Ajouter un README décrivant l'application.

**Résultat :** README complet avec features, setup, tech stack, structure du projet.

---

## 13. Licence

**Discussion :** La licence MIT avait été mise par défaut sans demander.

**Résultat :** Changée en GPL v3 selon la préférence de l'utilisateur.

---

## 14. Associations de fichiers — "Ouvrir avec"

**Demande :** Pouvoir ouvrir automatiquement les fichiers `.md` avec l'application depuis le Finder.

**Configuration :** Ajout de `fileAssociations` dans `tauri.conf.json` pour `.md`, `.markdown`, `.txt` avec les bons MIME types.

**Problème :** L'application se lance correctement en double-cliquant sur un `.md` dans le Finder, mais le fichier ne se charge pas dans l'éditeur.

**Investigation :**
- `std::env::args()` ne reçoit pas le chemin du fichier sur macOS (Apple Events ≠ CLI args)
- Utilisation de `RunEvent::Opened { urls }` pour intercepter l'événement macOS
- Double mécanisme : stockage dans un `Mutex<Option<String>>` + émission d'un événement `open-file`
- Le frontend appelle `invoke('get_open_file_path')` au montage pour récupérer le chemin

**Problème persistant :** Le backend recevait et transmettait bien le chemin, mais le fichier ne se chargeait toujours pas.

**Cause racine :** `readTextFile` du plugin `@tauri-apps/plugin-fs` utilise un système de scope qui n'autorise pas automatiquement les fichiers ouverts via Apple Events (contrairement aux fichiers ouverts via le dialog natif ou le drag-drop qui bénéficient de permissions transitoires).

**Solution finale :** Création d'une commande Rust `read_file_content` qui utilise `std::fs::read_to_string` directement, contournant le scope du plugin fs :

```rust
#[tauri::command]
fn read_file_content(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("Failed to read {}: {}", path, e))
}
```

Le frontend utilise `invoke('read_file_content', { path })` au lieu de `readTextFile(path)` pour l'ouverture de fichiers via association ou drag-drop.

---

## 15. Contrôle de fermeture — sauvegarde non enregistrée

**Demande :** Empêcher la perte de données en cas de fermeture accidentelle.

**Solution :**
- Interception de `onCloseRequested` sur la fenêtre Tauri
- Appel systématique de `event.preventDefault()` (nécessaire car le handler async empêche sinon la fermeture normale)
- Boîte de dialogue native via `message()` du plugin dialog avec boutons personnalisés : "Enregistrer", "Ne pas enregistrer", "Annuler"
- Fermeture explicite via `win.destroy()` dans tous les cas sauf "Annuler"
- Si "Enregistrer" et que le fichier n'existe pas encore → dialogue "Enregistrer sous" puis fermeture

**Difficulté :** La valeur de retour de `message()` avec boutons personnalisés est le texte du label (ex: `"Enregistrer"`) et non les clés génériques (`"Yes"`, `"Cancel"`).

**Permission ajoutée :** `core:window:allow-destroy` dans les capabilities.

---

## 16. Remplacement du textarea par CodeMirror 6

**Problème :** Le Cmd+Z annulait tout le contenu d'un coup au lieu de revenir mot par mot. Le binding réactif et les modifications programmatiques détruisaient la pile undo native du textarea.

**Solution choisie :** Remplacement complet du textarea par CodeMirror 6.

**Packages installés :** `codemirror`, `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/lang-markdown`, `@codemirror/language-data`, `@codemirror/theme-one-dark`

**Implémentation :**
- `EditorPane.vue` réécrit avec `EditorView` + `EditorState`
- Extension `history()` de `@codemirror/commands` pour undo/redo granulaire
- Thème personnalisé utilisant les CSS custom properties existantes
- Synchro bidirectionnelle avec le store Pinia (flag `ignoreUpdate` pour éviter les boucles)
- Fonctions exposées (`insertText`, `toggleInlineFormat`, `insertLinePrefix`, `insertBlock`) réécrites avec l'API CodeMirror (`view.dispatch`)
- Line wrapping activé, gutters masqués

**Problème annexe :** Le dossier `src-tauri/target/doc/` (312 Mo de docs Rust générées) saturait le file watcher de Vite, empêchant le dev server de répondre. Fix : exclusion de `**/src-tauri/**` dans `vite.config.js` + suppression des docs.

---

## 17. Raccourcis clavier de formatage

**Demande :** Ajouter des raccourcis clavier pour la mise en forme Markdown.

**Raccourcis implémentés :**
- Cmd+B — Gras
- Cmd+I — Italique
- Cmd+Shift+X — Barré
- Cmd+E — Code inline
- Cmd+K — Lien
- Cmd+Shift+K — Image
- Cmd+Shift+. — Blockquote
- Cmd+Shift+7 — Liste ordonnée
- Cmd+Shift+8 — Liste à puces
- Cmd+Shift+9 — Liste de tâches
- Cmd+Shift+H — Header ##
- Cmd+1 à 6 — H1 à H6

**Problème :** Cmd+3 et Cmd+4 ne fonctionnaient pas — macOS/WebKit interceptait ces raccourcis avant que le keydown n'arrive au JavaScript (même avec `capture: true` sur le listener).

**Solution :** Enregistrement de tous les raccourcis de formatage dans un menu natif Rust "Format" avec des accélérateurs (`CmdOrCtrl+1` etc.). Les événements menu sont transmis au frontend via `app.emit("menu-event", id)` et traités dans le listener existant. Les headings Cmd+1-6 passent par le menu natif, les autres raccourcis sont gérés à la fois par le keymap CodeMirror et le menu natif.

---

## 18. Dialogue "À propos"

**Demande :** Ajouter un dialogue "À propos" complet avec nom, version, icône, description, auteur, licence, lien GitHub et crédits.

**Implémentation :**
- Menu natif macOS "Markdown Editor" avec item "About Markdown Editor" ajouté côté Rust
- Composant `AboutDialog.vue` affiché en overlay (modal) avec backdrop
- Contenu : icône, nom, version 1.0.0, description, auteur (Mathieu Poignant), licence GPL v3, lien GitHub (ouvert via `@tauri-apps/plugin-shell`), crédits (Tauri 2, Vue.js 3, CodeMirror 6, marked.js)
- Fermeture par clic sur OK, clic sur le backdrop, ou touche Escape
- Icône copiée dans le dossier `public/` pour être accessible au frontend

---

## 19. Évaluation RGESN

**Demande :** Évaluer le projet selon le Référentiel Général d'Écoconception des Services Numériques.

**Résultat :** Score global de 4.5/5. Points forts : choix de Tauri (léger vs Electron), absence de réseau/serveur, architecture frontend sobre (5 composants, 371 lignes CSS). Rapport sauvegardé dans `docs/RGESN.md`.

**Axes d'amélioration identifiés :**
1. Prism.js — limiter aux langages utiles (déjà fait : 8 langages)
2. Google Fonts — passer en polices système ou WOFF2 embarqué
3. Lazy loading — charger AboutDialog et Prism à la demande
4. Code splitting — séparer CodeMirror en chunk vendor

---

## 20. Lazy loading (axe RGESN n°3)

**Demande :** Implémenter le lazy loading pour AboutDialog et Prism.js.

**Implémentation :**
- `AboutDialog` : chargé via `defineAsyncComponent()` — le chunk n'est téléchargé que quand l'utilisateur ouvre la boîte "À propos"
- `Prism.js` : `useMarkdownParser` restructuré avec `watchEffect` async — Prism et ses langages ne sont importés dynamiquement qu'au premier rendu d'un bloc de code (détection via regex `` ```\w+ ``)
- Le parsing Markdown sans code fonctionne sans charger Prism du tout

**Résultat :** Startup plus rapide, Prism séparé en chunk indépendant dans le build.

---

## 21. UX lien — sélection automatique du placeholder URL

**Demande :** Après insertion d'un lien (texte sélectionné → clic sur "Link" ou Cmd+K), le curseur restait sur le texte du lien. Comportement souhaité : sélectionner "url" dans `(url)` pour pouvoir taper l'URL directement.

**Solution :** Modification de `insertText()` dans `EditorPane.vue` — quand du texte est sélectionné et que `after` contient "url", la sélection post-insertion pointe sur le placeholder "url" au lieu du texte original. Même comportement pour l'insertion d'image (Cmd+Shift+K).

---

## 22. Renommage en « Markdown Live » et pistes App Store

**Demande :** que faudrait-il pour faire tourner l'application sur iPad ? Et renommer l'app.

**Réponse :** trois pistes comparées dans `docs/AppStore.md` : Tauri 2 iOS (une seule base de code, compte Apple Developer à 99 $/an, document picker obligatoire à la place du filesystem libre), PWA (gratuite, mais accès fichiers limité), et réécriture Swift/SwiftUI (la plus coûteuse). Le document retient Tauri 2 iOS et détaille les étapes de publication.

**Renommage :** nom d'affichage passé à « Markdown Live » dans `tauri.conf.json`, `index.html`, `lib.rs`, `AboutDialog.vue` et le store editor.

---

## 23. Images locales dans la preview

**Problème :** une image référencée en chemin relatif (`![](image.png)`) ne s'affichait pas dans la preview. La WebView ne peut pas lire un fichier du disque via un chemin relatif à la page.

**Solution :** un renderer `marked` personnalisé résout le chemin contre le dossier du fichier ouvert, puis le convertit avec `convertFileSrc()` pour le servir via le protocole `asset://` de Tauri. Les URL http(s), data: et absolues passent sans transformation.

Côté configuration : `assetProtocol` activé dans `tauri.conf.json`, CSP explicite (`img-src 'self' asset: https://asset.localhost`) à la place du `csp: null` précédent, et permissions `fs:allow-read-file` + `fs:scope` ajoutées. `useMarkdownParser` reçoit désormais le `filePath` en second argument.

---

## 24. Multi-onglets

**Demande :** éditer plusieurs fichiers en parallèle sans ouvrir plusieurs fenêtres.

**Conception :** spec écrite avant le code dans `docs/superpowers/specs/2026-06-08-multi-tab-editor-design.md`. Décisions prises : barre d'onglets entre la toolbar et l'éditeur, ouvrir un fichier déjà ouvert bascule sur son onglet, fermer le dernier onglet en crée un vide « Untitled », pas de limite d'onglets avec scroll horizontal au débordement, mode de layout global et non par onglet.

**Implémentation :**
- Store `editor.js` refondu autour d'un tableau `tabs: [{ id, filePath, content, savedContent }]` et d'un `activeTabId`. Les anciennes propriétés (`content`, `filePath`, `isDirty`, `fileName`) deviennent des computed projetés depuis l'onglet actif, ce qui évite de toucher aux composants qui les consommaient.
- Nouveau composant `TabBar.vue` : bouton de fermeture, bascule au clic, scroll horizontal.
- `EditorPane.vue` conserve un `EditorState` CodeMirror par onglet, ce qui préserve l'historique d'undo et la position du curseur.
- Raccourcis Cmd+T (nouvel onglet) et Cmd+W (fermer l'onglet).

**Deux corrections ont suivi :**
1. *Contenu qui bavait d'un onglet à l'autre.* Le watcher sur `content` courait avec celui sur `activeTabId` et injectait le contenu du nouvel onglet dans l'état CodeMirror de l'ancien avant la bascule. Réglé avec `flush: 'sync'` et un garde `switchingTab` pour imposer l'ordre.
2. *Position de scroll perdue.* L'offset de scroll est maintenant sauvegardé et restauré à côté de l'`EditorState`, chaque onglet retrouve son viewport.

---

## 25. Builds Windows, Linux et macOS universel via GitHub Actions

**Demande :** produire les installeurs des trois plateformes sans machine Windows ni Linux sous la main.

**Implémentation :** workflow `.github/workflows/release.yml` en matrice, un runner natif par cible :
- `macos-latest` : `.dmg` universel (aarch64 + x86_64 assemblés dans un seul bundle)
- `windows-latest` : `.msi` + `.exe` (NSIS)
- `ubuntu-22.04` : `.AppImage`, `.deb`, `.rpm`, cette version d'Ubuntu se liant à une glibc plus ancienne, l'AppImage tourne sur davantage de distributions

Déclencheurs : un tag `v*` construit et publie une GitHub Release, un lancement manuel se contente d'attacher les installeurs en artifacts.

**Blocage rencontré :** la compilation Windows échouait sur `E0599`. `RunEvent::Opened` n'existe que sur macOS, où il porte les événements d'ouverture par association de fichiers. Le handler et ses imports `Manager`/`RunEvent` sont passés sous `cfg(target_os = "macos")` ; les autres plateformes récupèrent le fichier initial via `argv`.

---

## 26. Renommage interne du projet

**Demande :** aligner les noms internes sur le nom d'affichage, resté « markdown-editor » dans le code alors que l'app s'appelait déjà « Markdown Live ».

**Changements :** package npm `markdown-editor` → `markdown-live`, crate et lib Rust `markdown-editor`/`markdown_editor_lib` → `markdown-live`/`markdown_live_lib`, titre du README et URL GitHub dans `AboutDialog.vue`. Le dépôt GitHub a été renommé au passage. Les documents historiques (ce journal, le plan daté) gardent l'ancien nom.

---

## 27. Preview blanche sur les fichiers contenant des blocs de code

**Symptôme :** la preview restait vide pour tout fichier contenant un bloc de code annoté d'un langage (`` ```js ``). Aucune erreur visible à l'écran.

**Diagnostic dans `useMarkdownParser.js`, trois défauts cumulés :**
1. `loadPrism()` chargeait le cœur de Prism et ses composants de langage dans un même `Promise.all`. Chaque composant est une IIFE qui référence le `Prism` global à l'évaluation et lève `ReferenceError: Prism is not defined` s'il passe avant le cœur, un ordre que le navigateur ne garantit pas. Le cœur est maintenant attendu avant les composants.
2. Le `watchEffect` async n'avait pas de `try/catch` : un échec de chargement laissait `html.value` non assigné, d'où la page blanche silencieuse. L'appel à Prism est enveloppé, avec repli sur des blocs de code sans coloration.
3. Le cache `prismReady` au niveau module restait empoisonné après un rejet, cassant tous les fichiers à blocs de code suivants jusqu'au redémarrage. Le cache se réinitialise désormais en cas d'échec.

`prism-markdown` a été ajouté aux langages chargés, les fichiers signalés en contenaient.

---

## 28. Version 1.0.1

Version portée à 1.0.1 dans `package.json`, `Cargo.toml`, `Cargo.lock`, `tauri.conf.json` et `AboutDialog.vue`, tag `v1.0.1` poussé. Le build macOS a été installé dans `/Applications/Markdown Live.app`.

---

## 29. Alerte de fermeture avec modifications non enregistrées

**Symptôme :** l'alerte ne s'affichait qu'avec le bouton rouge de la fenêtre, pas avec Cmd+Q ni Cmd+W. Son texte (« Des documents ont été modifiés. Voulez-vous quitter sans enregistrer ? ») était ambigu et elle ne proposait qu'un bouton OK.

**Diagnostic, trois causes distinctes :**
1. *Cmd+Q* : l'item prédéfini `quit()` du menu envoie `terminate:` directement à macOS. L'app se termine sans émettre `CloseRequested`, le front n'a aucune chance d'intervenir.
2. *Cmd+W et bouton × des onglets* : la confirmation passait par `window.confirm()`, que WKWebView (wry) n'implémente pas. L'appel renvoie `false` sans rien afficher : un onglet modifié ne se fermait jamais, en silence.
3. *Bouton OK unique* : le code passait `buttons: { yes, no }`, combinaison invalide pour `plugin-dialog` (il attend `yes/no/cancel` ou `ok/cancel`), d'où le repli sur un simple OK.

**Solution :**
- Nouveau composable `useCloseGuard.js` par lequel passent tous les chemins de fermeture (Cmd+W, Cmd+Q, bouton rouge, × d'onglet). Pour chaque onglet modifié, il bascule dessus et demande « Voulez-vous enregistrer les modifications apportées à « fichier.md » ? » avec deux boutons : « Ne pas sauvegarder » et « OK ».
- « OK » enregistre : fenêtre d'enregistrement pour un onglet sans nom, écriture directe sinon. Annuler la fenêtre d'enregistrement interrompt la fermeture. Toute réponse autre qu'un choix explicite annule aussi, pour ne jamais perdre de modifications par accident.
- Dans `lib.rs`, `close_window()` et `quit()` remplacés par des items maison « Close Tab » (Cmd+W) et « Quit Markdown Live » (Cmd+Q) qui émettent vers le front.
- `saveFile`/`saveFileAs` renvoient désormais `true`/`false` selon que l'enregistrement a eu lieu.

**Limite connue :** « Quitter » depuis le Dock passe toujours par `terminate:` et ferme sans alerte.

---

## 30. Version 1.0.2

Version portée à 1.0.2 dans `package.json`, `package-lock.json` (resté jusque-là sur `markdown-editor` 1.0.0), `Cargo.toml`, `Cargo.lock`, `tauri.conf.json` et `AboutDialog.vue`, tag `v1.0.2` poussé.

---

## 31. Décisions App Store : sandbox macOS et licence

**Décision :** l'app sera distribuée via l'App Store Apple. `docs/AppStore.md` gagne une section sur le Mac App Store (sandbox, « user-selected files », bookmarks, plan en trois étapes) et la décision de rester sous GPL v3 : l'auteur étant seul titulaire des droits, il peut publier sur l'App Store malgré l'incompatibilité GPL/DRM. Conditions à maintenir : un accord de contribution (CLA) avant de fusionner une PR externe, aucune dépendance GPL, audit des licences des crates Rust avant publication.

**Étape 1 : activer la sandbox.** `src-tauri/Entitlements.plist` déclare `app-sandbox`, `files.user-selected.read-write` et `network.client` (sans lui, ni images `https://` ni Google Fonts), référencé par `bundle.macOS.entitlements`. Les entitlements ne s'appliquent qu'à un build signé : les builds CI ne le sont pas, les releases publiées ne changent donc pas. Test local avec `APPLE_SIGNING_IDENTITY=- npm run tauri build -- --bundles app` (signature ad hoc). Ouvrir, enregistrer, enregistrer sous, glisser-déposer et « Ouvrir avec » fonctionnent sous sandbox sans changement de code. Piège : deux copies du même identifiant (`/Applications` non sandboxée, build de test sandboxé) font que le Finder peut lancer la mauvaise et ouvrir une seconde fenêtre.

**Étape 2 : accès au dossier pour les images locales.** La sandbox ne donne accès qu'au `.md` choisi, pas aux images voisines. Quand une image `asset://` déclenche `error`, la preview affiche un bandeau « Allow folder access » qui ouvre le sélecteur de dossier natif, ce qui accorde l'accès à l'app. Les images sont ensuite redemandées avec `?rev=N` pour ne pas réutiliser l'échec précédent. L'accès ne dure que la session ; le rendre permanent demanderait des security-scoped bookmarks (étape 3, avec fichiers récents ou restauration des onglets, non commencée).

**Deux bugs existants découverts pendant les tests :**
1. *Images `https://` bloquées.* La CSP posée à la §23 n'autorisait que `'self'`, `asset:` et `https://asset.localhost` dans `img-src`, alors que le renderer laisse passer les URL distantes. Ajout de `https:` et `data:`.
2. *Code sans couleurs, texte illisible en thème sombre.* Prism produisait des `<span class="token …">` mais aucune feuille de style ne les colorait : ajout de variables `--token-*` pour les thèmes clair, sombre et système. Par ailleurs `color` était fixé sur `body`, au-dessus de l'élément qui porte `data-theme` : la couleur claire du `:root` était héritée telle quelle, d'où du texte foncé sur fond foncé. La couleur est désormais résolue sur `.app-container`.

**Limite de l'outillage :** les refus de la sandbox ne se lisent que dans le journal système (`log`), inaccessible depuis la session de Claude Code (droits administrateur requis) ; les vérifications se sont faites à la main.

---

## 32. Version 1.0.3

Version portée à 1.0.3 (mêmes six fichiers qu'en 1.0.2). Contenu visible : images `https://` de nouveau affichées, coloration syntaxique des blocs de code, thème sombre lisible dans la preview. Le travail sur la sandbox est inclus mais inactif dans les builds publiés, qui ne sont pas signés.

---

## 33. Fichiers récents, restauration des onglets et bookmarks

**Étape 3 de la sandbox.** L'accès accordé par un dialogue, un glisser-déposer ou le Finder s'arrête à la fermeture de l'app. Pour le retrouver au lancement suivant, l'app crée un *security-scoped bookmark* pendant que l'accès est ouvert, puis le résout au démarrage.

**Rust.** `src-tauri/src/bookmarks.rs` expose `bookmark_create` et `bookmark_resolve` (via `objc2-foundation`, sur macOS seulement ; ailleurs les commandes échouent et le frontend garde les chemins bruts). Les bookmarks transitent en base64. La résolution suit un fichier déplacé, renouvelle un bookmark périmé et garde la portée d'accès ouverte pour la session. Entitlement ajouté : `com.apple.security.files.bookmarks.app-scope`. Un test unitaire couvre l'aller-retour création/résolution.

**Menu natif.** *File ▸ Open Recent* (10 entrées, « Clear Menu »), rempli par la commande `set_recent_files` ; les entrées émettent `recent:N` vers le frontend.

**Frontend.** `stores/access.js` garde récents, dossiers autorisés, session et bookmarks dans le `localStorage` (au lieu de `tauri-plugin-store`, pour éviter une dépendance de plus). `composables/useAccess.js` crée et résout les bookmarks. `useFileOperations` gagne `openPath` (point d'entrée unique pour dialogue, drop, Finder et récents), `openRecent` et `restoreSession`. Au lancement : dossiers d'images réactivés, onglets rouverts, puis fichier passé par le Finder. Le dossier choisi via « Allow folder access » est mémorisé : le bandeau ne revient plus pour lui.

**Limites :** le contenu non enregistré n'est pas restauré (la confirmation de fermeture s'en charge) ; les onglets sans fichier ne sont pas rouverts ; l'état vit dans le `localStorage` de la webview. Tests validés à la main sur un build sandboxé ad hoc.

---

## 34. Version 1.0.4

Version portée à 1.0.4 (mêmes six fichiers qu'en 1.0.3). Contenu visible : menu *Open Recent*, réouverture des onglets au lancement, dossier d'images mémorisé. Dans les builds publiés, non signés donc sans sandbox, les bookmarks ne servent pas : seuls les chemins sont mémorisés.

---

## 35. Audit des licences et mentions tierces

**Audit.** Lecture du champ `license` de chaque crate (`cargo metadata`) et de chaque paquet npm embarqué (`package-lock.json`, hors outils de dev). Aucune dépendance GPL ou LGPL imposée : tout est MIT, Apache-2.0, BSD, ISC, Zlib ou Unicode-3.0, sauf cinq crates en MPL-2.0 (`cssparser`, `cssparser-macros`, `dtoa-short`, `option-ext`, `selectors`, via Tauri). La MPL-2.0 est compatible avec la GPL v3 et ne pose pas de problème à l'App Store tant que les fichiers ne sont pas modifiés. `r-efi` propose LGPL en option, on retient MIT. Limite : on s'est fié aux licences déclarées, pas relu les fichiers de chaque crate.

**Manque corrigé : les mentions de licence.** MIT, BSD et Apache imposent de reproduire leurs avis dans les binaires distribués, ce que l'app ne faisait pas. `scripts/third-party-licenses.mjs` (`npm run licenses`) génère `THIRD_PARTY_LICENSES.txt` à la racine : 357 crates (union des quatre cibles livrées) et 101 paquets npm, un texte par licence distincte avec la liste des paquets concernés, plus les liens vers les sources des crates MPL-2.0. 49 crates ne publient aucun fichier de licence (famille `objc2`, `r-efi`, `selectors`…) : le script retombe sur le texte MIT standard avec les auteurs de `Cargo.toml`, ou sur le texte d'un paquet de même licence. La boîte « À propos » gagne un lien « Third-party licenses » qui affiche le fichier (chargé à la demande, 680 ko en un chunk séparé).

**À refaire** après tout changement de dépendances (`npm run licenses`).

**Reste à traiter :** polices Google Fonts chargées à l'exécution (licences OFL, mais envoi d'IP à Google et questionnaire de confidentialité), droits sur l'icône.

---

## 36. Polices embarquées

Les polices étaient chargées depuis Google Fonts à chaque lancement : l'adresse IP de l'utilisateur partait chez Google (à déclarer dans le questionnaire de confidentialité de l'App Store), et l'éditeur perdait ses polices hors ligne. Les cinq familles (Fira Code, JetBrains Mono, Source Code Pro, Inter, Merriweather, toutes SIL OFL) viennent désormais des paquets `@fontsource`, importées dans `src/main.js` (graisses 400/500, plus 600/700 pour Inter et 700 pour Merriweather, sous-ensembles latin et latin étendu : 24 fichiers `woff2`). Les trois `<link>` de `index.html` sont retirés et la CSP perd `fonts.googleapis.com` et `fonts.gstatic.com` (`font-src 'self' data:`). Les avis OFL entrent dans `THIRD_PARTY_LICENSES.txt` (regénéré). `network.client` reste nécessaire pour les images `https://`.

---

## 37. Fenêtre de réglages et réglages mémorisés

**Bug existant.** Changer la police de l'éditeur ne faisait rien : le code appelait `EditorView.editorAttributes.reconfigure`, qui n'existe pas (c'est une facette, pas un compartiment), et la feuille de style imposait de toute façon `font-family: var(--font-editor)`. La police passe maintenant par la variable CSS `--font-editor`, posée sur `.app-container`, et l'éditeur redemande une mesure à CodeMirror une fois la police chargée.

**Réglages.** Deux listes déroulantes dans la barre d'outils n'étaient pas ergonomiques (et la police de la preview n'avait aucun sélecteur). Nouvelle fenêtre `SettingsDialog.vue` : thème, police de l'éditeur, police de la preview, avec un échantillon sous chaque police. Elle s'ouvre par le bouton ⚙ (icône SVG) ou par *Markdown Live ▸ Settings…* (Cmd+,). La liste de la barre d'outils disparaît ; le bouton de thème reste. La police de la preview a une pile de secours (sans-serif pour Inter, serif pour les autres).

**Mémorisation.** Thème et polices étaient perdus à chaque lancement ; `stores/settings.js` les garde dans le `localStorage` et ne relit que des valeurs proposées par l'app.

---

## 38. Notes de version et version 1.0.5

**Notes de version.** Chaque release GitHub n'avait qu'une phrase générique. Nouveau `CHANGELOG.md` à la racine (en anglais, pour les utilisateurs, avec les versions 1.0.0 à 1.0.4 reconstituées) : une section `## [x.y.z] - date` par version. `scripts/release-notes.mjs` en extrait le texte du tag poussé ; le workflow `release.yml` l'utilise comme `releaseBody` et **échoue dès le début si la section manque ou est vide**, donc aucune version ne peut sortir sans notes. Les releases déjà publiées (1.0.0 à 1.0.4) n'ont pas été modifiées.

**Règle pour la suite :** ajouter la section du `CHANGELOG.md` avant de poser le tag, dans le même commit que le changement de version.

**Version 1.0.5.** Version portée à 1.0.5 (mêmes six fichiers). Contenu : fenêtre de réglages, réglages mémorisés, polices embarquées, mentions de licences tierces, correctif de la police de l'éditeur.

## 39. Version 1.0.6

La version affichée dans *About* n'est plus écrite en dur dans `AboutDialog.vue` : `vite.config.js` lit `package.json` et expose `__APP_VERSION__`. Un changement de version touche donc cinq fichiers (`package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock`, `tauri.conf.json`) plus la section du `CHANGELOG.md`.

---

## Résumé technique final

| Composant | Technologie |
|-----------|------------|
| Backend | Tauri 2 (Rust) |
| Frontend | Vite + Vue.js 3 (Composition API) |
| State | Pinia |
| Styling | Vanilla CSS (custom properties) |
| Markdown | marked.js (preview), CodeMirror 6 (éditeur) |
| Syntax highlighting | Prism.js (preview), CodeMirror lang-markdown (éditeur) |
| Plugins Tauri | fs, dialog, shell |
| Images locales | protocole `asset://` (`convertFileSrc`) |
| Multi-fichiers | onglets, un `EditorState` CodeMirror par onglet |
| Packaging | .app/.dmg (macOS universel), .msi/.exe (Windows), .AppImage/.deb/.rpm (Linux) |
| CI | GitHub Actions, matrice à trois runners natifs, Release sur tag `v*` |

**Repo :** https://github.com/mpoignant/markdown-live (renommé depuis `markdown-editor`)

**Dernière version documentée ici :** 1.0.6
