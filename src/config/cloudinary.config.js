'use strict';


/**
 * cloudinary.config.js
 * Mode DUAL :
 *   - Si CLOUDINARY_CLOUD_NAME est défini → Cloudinary (production/cloud)
 *   - Sinon → disque local (development/offline)
 */

const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const crypto  = require('crypto');
const logger  = require('../utils/logger');

const USE_CLOUDINARY = !!(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY    &&
  process.env.CLOUDINARY_API_SECRET
);

logger.info('upload.config.mode', { mode: USE_CLOUDINARY ? 'CLOUDINARY' : 'LOCAL_DISK' });


const allowedMimes = [
  'image/jpeg', 'image/jpg', 'image/png',
  'image/webp', 'image/gif', 'application/pdf',
];

const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf'];

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Format non supporté. Utilisez JPG, PNG, WEBP, GIF ou PDF.'), false);
  }
};

const safeFilename = (prefix, file) =>
  `${prefix}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`;


let cloudinary          = null;
let uploadProductImage  = null;
let uploadCategoryImage = null;
let uploadKycDocument   = null;

if (USE_CLOUDINARY) {
  const cloudinaryLib         = require('cloudinary').v2;
  const { CloudinaryStorage } = require('multer-storage-cloudinary-v2');

  cloudinaryLib.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  cloudinary = cloudinaryLib;

  const productImageStorage = new CloudinaryStorage({
    cloudinary: cloudinaryLib,
    params: {
      folder:          'marketplace/products',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
      transformation:  [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto:good' }],
    },
  });

  const categoryImageStorage = new CloudinaryStorage({
    cloudinary: cloudinaryLib,
    params: {
      folder:          'marketplace/categories',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation:  [{ width: 500, height: 500, crop: 'limit', quality: 'auto:good' }],
    },
  });

  const kycDocumentStorage = new CloudinaryStorage({
    cloudinary: cloudinaryLib,
    params: {
      folder:          'marketplace/kyc',
      allowed_formats: ['jpg', 'jpeg', 'png', 'pdf'],
    },
  });

  uploadProductImage = multer({
    storage:    productImageStorage,
    fileFilter,
    limits:     { fileSize: 5 * 1024 * 1024 },
  });

  uploadCategoryImage = multer({
    storage:    categoryImageStorage,
    fileFilter,
    limits:     { fileSize: 2 * 1024 * 1024 },
  });

  uploadKycDocument = multer({
    storage:    kycDocumentStorage,
    fileFilter,
    limits:     { fileSize: 5 * 1024 * 1024 },
  });
}


if (!USE_CLOUDINARY) {
  const uploadsDir = path.join(process.cwd(), 'uploads');

  ['uploads', 'uploads/products', 'uploads/categories', 'uploads/kyc'].forEach((dir) => {
    const fullPath = path.join(process.cwd(), dir);
    try {
      if (!fs.existsSync(fullPath)) fs.mkdirSync(fullPath, { recursive: true });
    } catch (err) {
      logger.error('upload.config.mkdir.failed', { dir: fullPath, error: err.message });
    }
  });

  const BASE_URL = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;

  const productDiskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(uploadsDir, 'products')),
    filename:    (_req, file, cb) => cb(null, safeFilename('product', file)),
  });

  const categoryDiskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(uploadsDir, 'categories')),
    filename:    (_req, file, cb) => cb(null, safeFilename('category', file)),
  });

  const kycDiskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(uploadsDir, 'kyc')),
    filename:    (_req, file, cb) => cb(null, safeFilename('kyc', file)),
  });

  /**
   * (déplacement du dossier, variable d'env différente) → URL malformée silencieuse.
   * path.relative(uploadsDir, destination) retourne toujours un chemin relatif
   * valide, même si uploadsDir change.
   */
  const localUrlTransform = (req, _res, next) => {
    if (Array.isArray(req.files) && req.files.length > 0) {
      req.files = req.files.map((f) => {
        const relativePath = path.relative(uploadsDir, f.destination);
        return {
          ...f,
          path:     `${BASE_URL}/uploads/${relativePath}/${f.filename}`,
          filename: f.filename,
        };
      });
    }
    if (req.file) {
      const relativePath = path.relative(uploadsDir, req.file.destination);
      req.file.path = `${BASE_URL}/uploads/${relativePath}/${req.file.filename}`;
    }
    next();
  };

  const wrapMulter = (multerInstance) => ({
    array:  (field, maxCount) => [multerInstance.array(field, maxCount), localUrlTransform],
    single: (field)           => [multerInstance.single(field), localUrlTransform],
  });

  uploadProductImage = wrapMulter(multer({
    storage:    productDiskStorage,
    fileFilter,
    limits:     { fileSize: 5 * 1024 * 1024 },
  }));

  uploadCategoryImage = wrapMulter(multer({
    storage:    categoryDiskStorage,
    fileFilter,
    limits:     { fileSize: 2 * 1024 * 1024 },
  }));

  uploadKycDocument = wrapMulter(multer({
    storage:    kycDiskStorage,
    fileFilter,
    limits:     { fileSize: 5 * 1024 * 1024 },
  }));
}


const deleteImage = async (publicId) => {
  if (USE_CLOUDINARY && cloudinary) {
    return cloudinary.uploader.destroy(publicId);
  }

  const tryPaths = [
    path.join(process.cwd(), 'uploads', 'products',   publicId),
    path.join(process.cwd(), 'uploads', 'categories', publicId),
    path.join(process.cwd(), 'uploads', 'kyc',        publicId),
    path.join(process.cwd(), publicId),
  ];

  for (const filePath of tryPaths) {
    try {
      await fs.promises.unlink(filePath);
      return { result: 'ok', path: filePath };
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.error('upload.deleteImage.failed', { path: filePath, error: err.message });
      }
    }
  }

  return { result: 'not_found' };
};

const deleteMultipleImages = async (publicIds) => {
  if (USE_CLOUDINARY && cloudinary) {
    return cloudinary.api.delete_resources(publicIds);
  }
  await Promise.allSettled(publicIds.map((id) => deleteImage(id)));
  return { result: 'ok' };
};


module.exports = {
  cloudinary,
  USE_CLOUDINARY,
  uploadProductImage,
  uploadCategoryImage,
  uploadKycDocument,
  deleteImage,
  deleteMultipleImages,
};