const express = require('express');
const router = express.Router();
const movieController = require('../controllers/movie.controller');

// CRUD routes
router.get('/', movieController.getAllMovies);
router.get('/:id', movieController.getMovieById);
router.post('/', movieController.createMovie);
router.put('/:id', movieController.updateMovie);
router.delete('/:id', movieController.deleteMovie);

// Stream route
router.get('/:id/stream', movieController.streamMovie);

// Search route
router.get('/search', movieController.searchMovies);

module.exports = router;