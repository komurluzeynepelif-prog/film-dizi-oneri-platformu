const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const engagementController = require('../controllers/engagementController');

router.get('/ratings/:tmdbId', engagementController.getMovieRatings);
router.post('/ratings', authMiddleware, engagementController.upsertRating);

router.get('/comments/:tmdbId', engagementController.getComments);
router.post('/comments', authMiddleware, engagementController.addComment);

module.exports = router;