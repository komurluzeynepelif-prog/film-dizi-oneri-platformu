const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/authMiddleware');
const admin = require('../controllers/adminController');

const router = express.Router();

// Tüm admin uç noktaları giriş + admin rolü ister
router.use(authMiddleware, requireAdmin);

router.get('/stats', admin.getStats);

router.get('/users', admin.listUsers);
router.patch('/users/:id', admin.updateUser);
router.delete('/users/:id', admin.deleteUser);

router.get('/comments', admin.listComments);
router.delete('/comments/:id', admin.deleteComment);

router.get('/moods', admin.listMoods);
router.post('/moods', admin.saveMood);
router.put('/moods/:id', admin.saveMood);
router.delete('/moods/:id', admin.deleteMood);

router.get('/media', admin.listMedia);
router.post('/media', admin.createMedia);
router.put('/media/:id', admin.updateMedia);
router.delete('/media/:id', admin.deleteMedia);

module.exports = router;
