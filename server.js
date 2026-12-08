const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3007;

app.use(express.json()); // читает JSON из тела запроса в req.body
app.use(express.static(path.join(__dirname, 'public')));

// sort_order: целое число, 0 или больше
const isValidSortOrder = (n) => Number.isInteger(n) && n >= 0;

// GET /api/photos[?album_id=2]
app.get('/api/photos', (req, res) => {
  if (req.query.album_id === undefined) {
    return res.json(db.getPhotos());
  }
  const albumId = Number(req.query.album_id);
  if (!Number.isInteger(albumId)) {
    return res.status(400).json({ error: 'album_id must be an integer' });
  }
  res.json(db.getPhotos(albumId));
});

// POST /api/photos
app.post('/api/photos', (req, res) => {
  const { album_id, filename, caption = '', sort_order } = req.body || {};

  if (!Number.isInteger(album_id) || typeof filename !== 'string' || !filename.trim()) {
    return res.status(400).json({ error: 'album_id (integer) and filename are required' });
  }
  if (sort_order !== undefined && !isValidSortOrder(sort_order)) {
    return res.status(400).json({ error: 'sort_order must be a non-negative integer' });
  }
  const photo = db.createPhoto({ album_id, filename, caption: String(caption), sort_order });
  res.status(201).json(photo);
});

// PUT /api/photos/:id — изменение sort_order
app.put('/api/photos/:id', (req, res) => {
  const { sort_order } = req.body || {};

  if (!isValidSortOrder(sort_order)) {
    return res.status(400).json({ error: 'sort_order must be a non-negative integer' });
  }
  const photo = db.updateSortOrder(Number(req.params.id), sort_order);
  if (!photo) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  res.json(photo);
});

// DELETE /api/photos/:id — удаление и перенумерация альбома
app.delete('/api/photos/:id', (req, res) => {
  const deleted = db.deletePhoto(Number(req.params.id));
  if (!deleted) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  res.json({ message: 'Photo deleted' });
});

app.listen(PORT, () => console.log(`Server: http://localhost:${PORT}`));
