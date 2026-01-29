// controllers/matrixController.js
const { getMatrixTree } = require('../services/matrixService');

exports.getTree = async (req, res) => {
  try {
    const tree = await getMatrixTree(req.params.userId);
    res.json({ tree });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch matrix tree' });
  }
};
