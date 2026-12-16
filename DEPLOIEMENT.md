# Mettre « Mes courses » en ligne pour l'utiliser sur le téléphone

L'appli n'a besoin que d'un hébergement de fichiers statiques en `https` (nécessaire à la géolocalisation, à l'installation sur l'écran d'accueil et au mode hors connexion). Rien d'autre à installer côté serveur.

Ce qui sera public : le code (recettes comprises). Ce qui ne l'est pas : tes données (stock, courses, chats), qui restent dans le navigateur de ton téléphone.

## À faire avec un compte PERSONNEL (pas le compte L'Oréal / Azure DevOps de l'entreprise)

### Option A : GitHub Pages (recommandée, gratuite, mises à jour faciles)
1. Créer un compte GitHub avec une adresse personnelle, puis un dépôt public nommé `mes-courses`.
2. Dans ce dossier, avant le premier commit, définir une identité **locale** (la configuration globale de ce PC contient l'identité professionnelle, qui ne doit pas apparaître dans un dépôt public) :
   ```
   git init -b main
   git config user.name  "Ton pseudo"
   git config user.email "ton.adresse.perso@exemple.fr"
   git add . && git commit -m "Première version"
   git remote add origin https://github.com/<ton-compte>/mes-courses.git
   git push -u origin main
   ```
3. Sur GitHub : Settings > Pages > Source : branche `main`, dossier `/ (root)`.
4. L'adresse sera `https://<ton-compte>.github.io/mes-courses/` (quelques minutes après le premier envoi).

### Option B : Netlify (sans git, par glisser-déposer)
1. Créer un compte Netlify avec une adresse personnelle.
2. Déposer le dossier `MesCourses` dans la zone « drag and drop » de Netlify (page « Add new site > Deploy manually »).
3. Netlify donne une adresse en `https`.

## Sur le téléphone
1. Ouvrir l'adresse dans Chrome (Android) ou Safari (iPhone).
2. Menu du navigateur > « Ajouter à l'écran d'accueil » / « Installer l'application ».
3. Autoriser la position quand le navigateur la demande (onglet Magasins).
4. Pour reprendre tes données du PC : onglet Stock > « Exporter mes données », envoyer le fichier sur le téléphone, puis « Importer ».

## Mises à jour
Quand le code change, republier (option A : `git add . && git commit && git push` ; option B : redéposer le dossier). Le cache hors connexion se met à jour au chargement suivant avec le réseau. Si une ancienne version reste affichée, changer `NOM` dans `sw.js` (`mescourses-v2`...).

## À savoir
- Les données sont par appareil et par navigateur. Vider les données du navigateur les efface : exporter de temps en temps.
- Ne pas publier le dossier `tests/` n'est pas nécessaire, mais il peut être exclu sans conséquence.
