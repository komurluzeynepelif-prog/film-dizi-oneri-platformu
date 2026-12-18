const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const socialController = require('../controllers/socialController');

router.post('/requests', authMiddleware, socialController.sendRequest);
router.get('/requests/incoming', authMiddleware, socialController.getIncomingRequests);
router.patch('/requests/:requestId', authMiddleware, socialController.respondRequest);
router.get('/friends', authMiddleware, socialController.getFriends);
router.get('/common-movies/:friendId', authMiddleware, socialController.getCommonMovies);
router.get('/badge', authMiddleware, socialController.getUserBadge);

module.exports = router;