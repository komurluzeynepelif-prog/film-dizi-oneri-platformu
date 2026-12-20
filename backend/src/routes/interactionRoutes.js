const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const controller = require('../controllers/interactionController');

const router = express.Router();

router.use(authMiddleware);
router.get('/ratings', controller.listRatings);
router.get('/ratings/:tmdbId', controller.getRating);
router.post('/ratings', controller.saveRating);
router.delete('/ratings/:tmdbId', controller.deleteRating);
router.get('/comments/:tmdbId', controller.listComments);
router.post('/comments', controller.createComment);
router.delete('/comments/:commentId', controller.deleteComment);

module.exports = router;
