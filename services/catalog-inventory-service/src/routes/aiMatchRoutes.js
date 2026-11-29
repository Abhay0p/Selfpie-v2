import express from 'express';
import multer from 'multer';
import { matchAIList } from '../controllers/aiMatchController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      const err = new Error('Only image uploads are allowed');
      err.statusCode = 400;
      cb(err);
    }
  },
});

router.post('/ai-match/:shopId', requireAuth, upload.single('listImage'), matchAIList);

export default router;
