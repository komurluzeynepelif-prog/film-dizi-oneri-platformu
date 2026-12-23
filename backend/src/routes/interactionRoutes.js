const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const controller = require('../controllers/mediaInteractionController');

const router = express.Router();

router.use(authMiddleware);

router.get('/ratings/:tmdbId', controller.getRating);
router.post('/ratings', controller.upsertRating);
router.delete('/ratings/:tmdbId', controller.deleteRating);

router.get('/comments/:tmdbId', controller.listComments);
router.post('/comments', controller.createComment);
router.delete('/comments/:id', controller.deleteComment);

module.exports = router;