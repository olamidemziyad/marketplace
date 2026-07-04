# Structure du Projet - Marketplace

## Vue d'ensemble
Ce document présente la structure de l'architecture du projet en se concentrant sur les trois couches principales : **Controllers**, **Models** et **Routes**.

---

## Architecture générale

```
src/
├── app.js                          # Point d’entrée principal de l’application
├── server.js                       # Démarrage du serveur HTTP
├── PROJECT_STRUCTURE.md            # Documentation de la structure du projet
├── marketplaceStructure.md         # Documentation complémentaire
├── config/                         # Configuration de l’application
│   ├── bullmq.js
│   ├── cloudinary.config.js
│   ├── config.js
│   ├── database.js
│   ├── env.js
│   └── redis.js
├── controllers/                   # Logique métier et gestion des requêtes
│   ├── address.controller.js
│   ├── admin.controller.js
│   ├── auth.controller.js
│   ├── cart.controller.js
│   ├── category.controller.js
│   ├── commission.controller.js
│   ├── delivery.controller.js
│   ├── notification.controller.js
│   ├── notificationTest.controller.js
│   ├── order.controller.js
│   ├── payment.controller.js
│   ├── payout.controller.js
│   ├── product.controller.js
│   ├── productImage.controller.js
│   ├── productVariant.controller.js
│   ├── refund.controller.js
│   ├── return.controller.js
│   ├── review.controller.js
│   ├── search.controller.js
│   ├── seller.controller.js
│   ├── store.controller.js
│   ├── user.controller.js
│   ├── wallet.controller.js
│   └── webhook.controller.js
├── cron/                           # Tâches planifiées
│   └── abandonCart.js
├── middlewares/                    # Middlewares Express
│   ├── auth.middleware.js
│   ├── authorize.js
│   ├── error.middleware.js
│   ├── requestId.middleware.js
│   └── vendor.middleware.js
├── migrations/                     # Migrations Sequelize
├── models/                         # Modèles de données
│   ├── Address.js
│   ├── Cart.js
│   ├── CartItem.js
│   ├── Category.js
│   ├── Commission.js
│   ├── Delivery.js
│   ├── index.js
│   ├── LedgerEntry.js
│   ├── notification.js
│   ├── Order.js
│   ├── OrderItem.js
│   ├── Payment.js
│   ├── Payout.js
│   ├── PayoutOrder.js
│   ├── Product.js
│   ├── ProductImage.js
│   ├── ProductVariant.js
│   ├── Refund.js
│   ├── Return.js
│   ├── Review.js
│   ├── SellerProfile.js
│   ├── Store.js
│   ├── User.js
│   ├── Wallet.js
│   ├── WalletTransaction.js
│   └── Webhook.js
├── routes/                         # Définition des endpoints API
│   ├── address.routes.js
│   ├── admin.routes.js
│   ├── auth.routes.js
│   ├── cart.routes.js
│   ├── category.routes.js
│   ├── commission.routes.js
│   ├── delivery.routes.js
│   ├── index.js
│   ├── mailTest.routes.js
│   ├── notification.routes.js
│   ├── notificationTest.routes.js
│   ├── order.routes.js
│   ├── payment.routes.js
│   ├── payout.routes.js
│   ├── product.routes.js
│   ├── productImage.routes.js
│   ├── productVariant.routes.js
│   ├── refund.routes.js
│   ├── return.routes.js
│   ├── review.routes.js
│   ├── search.routes.js
│   ├── seller.routes.js
│   ├── store.routes.js
│   ├── user.routes.js
│   ├── wallet.routes.js
│   └── webhook.routes.js
├── scripts/                        # Scripts utilitaires et d’administration
│   ├── check-migrations.js
│   ├── check-syntax.js
│   ├── create-admin.js
│   ├── reset-db-hard.js
│   └── sync-db.js
├── services/                       # Services métier et intégrations externes
│   ├── address.service.js
│   ├── admin.service.js
│   ├── auth.service.js
│   ├── cart.service.js
│   ├── category.service.js
│   ├── commission.service.js
│   ├── delivery.service.js
│   ├── index.js
│   ├── mailService.js
│   ├── mailTransport.js
│   ├── notification.service.js
│   ├── order.service.js
│   ├── pawapay.service.js
│   ├── payout.service.js
│   ├── product.service.js
│   ├── productImage.service.js
│   ├── productVariant.service.js
│   ├── refund.service.js
│   ├── return.service.js
│   ├── review.service.js
│   ├── search.service.js
│   ├── seller.service.js
│   ├── store.service.js
│   ├── user.service.js
│   ├── wallet.service.js
│   ├── webhook.service.js
│   └── payment/
├── utils/                          # Utilitaires transverses
│   ├── apiResponse.js
│   ├── cameroonPhone.js
│   ├── constants.js
│   ├── createError.js
│   ├── generateReference.js
│   ├── ipKeyGenerator.js
│   ├── logger.js
│   ├── orderStatus.js
│   ├── pagination.js
│   └── token.js
├── validators/                     # Validation des entrées
│   ├── address.validator.js
│   ├── admin.validator.js
│   ├── auth.validator.js
│   ├── cart.validator.js
│   ├── category.validator.js
│   ├── commission.validator.js
│   ├── common.js
│   ├── delivery.validator.js
│   ├── index.js
│   ├── notification.validator.js
│   ├── order.validator.js
│   ├── payment.validator.js
│   ├── payout.validator.js
│   ├── product.validator.js
│   ├── productImage.validator.js
│   ├── productVariant.validator.js
│   ├── refund.validator.js
│   ├── return.validator.js
│   ├── review.validator.js
│   ├── search.validator.js
│   ├── seller.validator.js
│   ├── Store.validator.js
│   ├── user.validator.js
│   ├── wallet.validator.js
│   └── webhook.validator.js
├── workers/                        # Workers et files de traitement asynchrones
│   ├── email.worker.js
│   ├── index.js
│   ├── processors/
│   └── queues/
└── validators/note.Txt             # Note interne
```

---

## Détail des dossiers principaux

### 1️ CONTROLLERS (24 fichiers)
Gère la logique métier et les requêtes HTTP

```
controllers/
├── auth.controller.js                # Authentification (login, register, logout)
├── user.controller.js                # Gestion des utilisateurs
├── address.controller.js             # Adresses de livraison
├── seller.controller.js              # Profils vendeurs
├── store.controller.js               # Gestion des magasins
├── admin.controller.js               # Fonctions administrateur
│
├── product.controller.js             # Produits
├── productImage.controller.js        # Images des produits
├── productVariant.controller.js      # Variantes de produits
├── category.controller.js            # Catégories
├── search.controller.js              # Recherche et filtrage
│
├── cart.controller.js                # Panier
├── order.controller.js               # Commandes
│
├── payment.controller.js             # Paiements
├── refund.controller.js              # Remboursements
├── wallet.controller.js              # Portefeuille
│
├── delivery.controller.js            # Livraisons
├── return.controller.js              # Retours
├── notification.controller.js        # Notifications
├── notificationTest.controller.js    # Test notifications
│
├── review.controller.js              # Avis clients
├── commission.controller.js          # Commissions vendeurs
├── payout.controller.js              # Paiements aux vendeurs
└── webhook.controller.js             # Webhooks
```

---

### 2️ MODELS (26 fichiers)
Définit les schémas et modèles de données

```
models/
├── User.js                      # Utilisateur
├── SellerProfile.js             # Profil vendeur
├── Store.js                     # Magasin
├── Address.js                   # Adresse
│
├── Product.js                   # Produit
├── ProductImage.js              # Image produit
├── ProductVariant.js            # Variante produit
├── Category.js                  # Catégorie
│
├── Cart.js                      # Panier
├── CartItem.js                  # Article panier
│
├── Order.js                     # Commande
├── OrderItem.js                 # Article commande
│
├── Payment.js                   # Paiement
├── Refund.js                    # Remboursement
├── Wallet.js                    # Portefeuille
├── WalletTransaction.js         # Transaction portefeuille
├── LedgerEntry.js               # Entrée grand livre
│
├── Delivery.js                  # Livraison
├── Return.js                    # Retour
├── notification.js              # Notification
├── Review.js                    # Avis
├── Commission.js                # Commission
├── Payout.js                    # Paiement vendeur
├── PayoutOrder.js               # Commande de paiement
├── Webhook.js                   # Webhook
│
└── index.js                     # Exports des modèles
```

---

### 3️ ROUTES (26 fichiers)
Définit les endpoints API et les middlewares associés

```
routes/
├── auth.routes.js                  # POST /auth/login, /auth/register, /auth/logout
├── user.routes.js                  # GET/PUT /users/:id
├── address.routes.js               # GET/POST/PUT/DELETE /addresses
├── seller.routes.js                # GET/POST /sellers
├── store.routes.js                 # GET/POST /stores
├── admin.routes.js                 # GET/POST/PUT /admin/*
│
├── product.routes.js               # GET/POST/PUT /products
├── productImage.routes.js          # POST/DELETE /products/:id/images
├── productVariant.routes.js        # GET/POST/PUT /products/:id/variants
├── category.routes.js              # GET/POST/PUT /categories
├── search.routes.js                # GET /search
│
├── cart.routes.js                  # GET/POST/PUT/DELETE /carts
│
├── order.routes.js                 # GET/POST/PUT /orders
│
├── payment.routes.js               # POST /payments
├── refund.routes.js                # POST /refunds
├── wallet.routes.js                # GET/POST /wallets
│
├── delivery.routes.js              # GET/POST/PUT /deliveries
├── return.routes.js                # POST /returns
├── notification.routes.js          # GET /notifications
├── notificationTest.routes.js      # POST /notifications/test
│
├── review.routes.js                # POST /reviews
├── commission.routes.js            # GET /commissions
├── payout.routes.js                # GET/POST /payouts
├── webhook.routes.js               # POST /webhooks
├── mailTest.routes.js              # POST /mail/test
│
└── index.js                        # Agrégation de toutes les routes
```

---

## Flux de requête typique

```
REQUEST
   ↓
routes/xxx.routes.js  (Définit l'endpoint)
   ↓
middlewares/          (Validation, authentification)
   ↓
controllers/xxx.controller.js  (Logique métier)
   ↓
models/Xxx.js         (Accès aux données)
   ↓
DATABASE
   ↓
RESPONSE
```

---

## Groupes fonctionnels

### Authentification et utilisateurs
- **Controllers:** `auth`, `user`, `seller`
- **Models:** `User`, `SellerProfile`
- **Routes:** `auth`, `user`, `seller`

### Catalogue et produits
- **Controllers:** `product`, `productImage`, `productVariant`, `category`, `search`
- **Models:** `Product`, `ProductImage`, `ProductVariant`, `Category`
- **Routes:** `product`, `productImage`, `productVariant`, `category`, `search`

### Panier et commandes
- **Controllers:** `cart`, `order`
- **Models:** `Cart`, `CartItem`, `Order`, `OrderItem`
- **Routes:** `cart`, `order`

### Paiements et portefeuille
- **Controllers:** `payment`, `refund`, `wallet`, `payout`
- **Models:** `Payment`, `Refund`, `Wallet`, `WalletTransaction`, `Payout`
- **Routes:** `payment`, `refund`, `wallet`, `payout`

### Livraison et logistique
- **Controllers:** `delivery`, `return`, `address`
- **Models:** `Delivery`, `Return`, `Address`
- **Routes:** `delivery`, `return`, `address`

### Notifications et avis
- **Controllers:** `notification`, `review`
- **Models:** `Notification`, `Review`
- **Routes:** `notification`, `review`

### Administration et configuration
- **Controllers:** `admin`, `webhook`, `commission`
- **Models:** `Commission`, `Webhook`, `LedgerEntry`
- **Routes:** `admin`, `webhook`, `commission`

---

## Statistiques

| Catégorie | Nombre de fichiers |
|-----------|-------------------|
| Controllers | 24 |
| Models | 26 |
| Routes | 26 |
| **Total** | **76** |

---

## Points clés

- **Séparation des responsabilités :** Controllers (logique), Models (données), Routes (endpoints)
- **Organisation modulaire :** Un controller/model/route par domaine métier
- **Évolutivité :** Facile d'ajouter de nouvelles fonctionnalités
- **Maintenabilité :** Structure claire et prévisible

---

**Dernière mise à jour:** 2026-07-04
