const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const favoritesController = require('../controllers/favoritesController');

const router = express.Router();

router.use(authMiddleware);
router.get('/', favoritesController.getItems);
router.post('/', favoritesController.addItem);
router.delete('/:tmdbId', favoritesController.removeItem);

module.exports = router;
