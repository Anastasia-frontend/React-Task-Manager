const express = require('express');
const router = express.Router();
const { getAllStages } = require('../controllers/stages.cjs');

router.route('/').get(getAllStages);

module.exports = router;

