# TryFi

Colliers GPS TryFi pour chiens : position, batterie, activité, mode perdu

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **TryFi** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte TryFi (celui de l'application mobile). Cliquez sur **Tester la connexion** pour les vérifier, puis enregistrez.

- **Intervalle de rafraîchissement** : fréquence de lecture du cloud TryFi (120 s par défaut, une minute minimum). Gladys interroge l'intégration chaque minute, qui ignore les interrogations intermédiaires.
- **Seuil de batterie faible** : le niveau (20 % par défaut) sous lequel le déclencheur _Batterie faible_ part.

L'intégration passe par le cloud TryFi : TryFi n'offre pas d'API locale, une connexion Internet est donc nécessaire. Votre mot de passe est conservé par Gladys et envoyé uniquement à TryFi.

## Appareils

Lancez une **découverte** : chaque chien équipé d'un collier apparaît comme un appareil nommé _Nom (TryFi)_. Fonctions : batterie, charge, mode perdu (interrupteur), lumière du collier (interrupteur), latitude, longitude, en balade, lieu, pas du jour, distance du jour (m) et sommeil du jour (s). Latitude et longitude sont deux fonctions séparées, utilisables dans une scène ou sur une carte. Une valeur que TryFi ne fournit pas (par exemple la charge d'un collier V2) n'est pas publiée.

## Scènes et tableaux de bord

**Déclencheurs** : _Mode perdu modifié_, _Activité modifiée_ (balade ou repos, avec le lieu) et _Batterie faible_. Ils partent une fois par changement, jamais à chaque lecture, et fournissent le nom du chien comme variable.

**Actions** : _Régler le mode perdu_, _Régler la lumière du collier_ et _Rafraîchir les colliers_. Une action ne déclenche jamais de déclencheur : une scène ne peut donc pas boucler sur elle-même.

**Tableau de bord** : ajoutez le widget _Collier du chien_ et choisissez le collier dans ses réglages. Il affiche en direct la batterie et les pas, puis l'activité, le lieu, la connexion et le mode perdu, avec deux boutons : mode perdu (avec confirmation) et lumière du collier.

## Limites

La position vient du dernier relevé du collier : elle est rafraîchie toutes les quelques minutes, bien plus souvent en mode perdu. L'intégration n'est pas affiliée à TryFi.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-tryfi/issues).
