const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const controller = require('../controllers/mediaInteractionController');

const router = express.Router();

// Yorumları herkes okuyabilir; yazmak ve silmek için giriş gerekir
router.get('/comments/:tmdbId', controller.listComments);

router.get('/ratings/:tmdbId', authMiddleware, controller.getRating);
router.post('/ratings', authMiddleware, controller.upsertRating);
router.delete('/ratings/:tmdbId', authMiddleware, controller.deleteRating);

router.post('/comments', authMiddleware, controller.createComment);
router.delete('/comments/:id', authMiddleware, controller.deleteComment);

module.exports = router;
