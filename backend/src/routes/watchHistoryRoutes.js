const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const watchHistoryController = require('../controllers/watchHistoryController');

const router = express.Router();

router.use(authMiddleware);
router.get('/', watchHistoryController.getWatchHistory);
router.post('/', watchHistoryController.markWatched);
router.delete('/:tmdbId', watchHistoryController.removeWatched);

module.exports = router;
