const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const watchlistController = require('../controllers/watchlistController');

router.get('/', authMiddleware, watchlistController.getItems);
router.post('/', authMiddleware, watchlistController.addItem);
router.delete('/:tmdbId', authMiddleware, watchlistController.removeItem);

module.exports = router;