const express = require('express');
const discoveryController = require('../controllers/discoveryController');

const router = express.Router();

router.get('/health', discoveryController.health);
router.get('/trending', discoveryController.getTrending);
router.get('/catalog', discoveryController.getCatalog);
router.get('/popular', discoveryController.getPopular);
router.get('/search', discoveryController.search);
router.get('/movies/:tmdbId', discoveryController.getMovieById);
router.get('/moods', discoveryController.getMoods);

module.exports = router;