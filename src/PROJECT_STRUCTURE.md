# 📁 Structure du Projet - Marketplace

## Vue d'ensemble
Ce document présente la structure de l'architecture du projet en se concentrant sur les trois couches principales : **Controllers**, **Models** et **Routes**.

---

## 🏗️ Architecture Générale

```
src/
├── controllers/        # Logique métier
├── models/            # Schémas et modèles de données
├── routes/            # Définition des endpoints API
├── middlewares/       # Middlewares personnalisés
├── services/          # Services métier
├── utils/             # Utilitaires
├── validators/        # Validateurs
├── config/            # Configuration
├── cron/              # Tâches planifiées
├── migrations/        # Migrations BD
└── workers/           # Workers asynchrones
```

---

## 📋 Détail des Dossiers Principaux

### 1️⃣ CONTROLLERS (23 fichiers)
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
├── orderItem.controller.js           # Articles de commande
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

### 2️⃣ MODELS (26 fichiers)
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
├── Notification.js              # Notification
├── Review.js                    # Avis
├── Commission.js                # Commission
├── Payout.js                    # Paiement vendeur
├── PayoutOrder.js               # Commande de paiement
├── Webhook.js                   # Webhook
│
└── index.js                     # Exports des modèles
```

---

### 3️⃣ ROUTES (26 fichiers)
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

## 🔄 Flux de Requête Typique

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

## 🗂️ Groupes Fonctionnels

### 👤 Authentification & Utilisateurs
- **Controllers:** `auth`, `user`, `seller`
- **Models:** `User`, `SellerProfile`
- **Routes:** `auth`, `user`, `seller`

### 🛒 Catalogue & Produits
- **Controllers:** `product`, `productImage`, `productVariant`, `category`, `search`
- **Models:** `Product`, `ProductImage`, `ProductVariant`, `Category`
- **Routes:** `product`, `productImage`, `productVariant`, `category`, `search`

### 🛍️ Panier & Commandes
- **Controllers:** `cart`, `order`
- **Models:** `Cart`, `CartItem`, `Order`, `OrderItem`
- **Routes:** `cart`, `order`

### 💳 Paiements & Portefeuille
- **Controllers:** `payment`, `refund`, `wallet`, `payout`
- **Models:** `Payment`, `Refund`, `Wallet`, `WalletTransaction`, `Payout`
- **Routes:** `payment`, `refund`, `wallet`, `payout`

### 📦 Livraison & Logistique
- **Controllers:** `delivery`, `return`, `address`
- **Models:** `Delivery`, `Return`, `Address`
- **Routes:** `delivery`, `return`, `address`

### 🔔 Notifications & Avis
- **Controllers:** `notification`, `review`
- **Models:** `Notification`, `Review`
- **Routes:** `notification`, `review`

### ⚙️ Admin & Configuration
- **Controllers:** `admin`, `webhook`, `commission`
- **Models:** `Commission`, `Webhook`, `LedgerEntry`
- **Routes:** `admin`, `webhook`, `commission`

---

## 📊 Statistiques

| Catégorie | Nombre de fichiers |
|-----------|-------------------|
| Controllers | 23 |
| Models | 26 |
| Routes | 26 |
| **Total** | **75** |

---

## 🎯 Points Clés

✅ **Séparation des responsabilités :** Controllers (logique), Models (données), Routes (endpoints)  
✅ **Organisation modulaire :** Un controller/model/route par domaine métier  
✅ **Évolutivité :** Facile d'ajouter de nouvelles fonctionnalités  
✅ **Maintenabilité :** Structure claire et prévisible  

---

**Dernière mise à jour:** 2026-06-18
