// Работа с базой данных: таблица и CRUD-функции
const path = require('path');
const { DatabaseSync } = require('node:sqlite'); // SQLite, встроенный в Node.js

// Файл photos.db создаётся сам при первом запуске
const db = new DatabaseSync(path.join(__dirname, 'photos.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS photos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    album_id   INTEGER NOT NULL,
    filename   TEXT    NOT NULL,
    caption    TEXT    NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL CHECK (sort_order >= 0)
  )
`);

// READ: все фото или фото одного альбома
function getPhotos(albumId) {
  if (albumId === undefined) {
    return db.prepare('SELECT * FROM photos ORDER BY sort_order ASC, id ASC').all();
  }
  return db
    .prepare('SELECT * FROM photos WHERE album_id = ? ORDER BY sort_order ASC, id ASC')
    .all(albumId);
}

// READ: одно фото по id
function getPhoto(id) {
  return db.prepare('SELECT * FROM photos WHERE id = ?').get(id);
}

// CREATE: если sort_order не передан, фото встаёт в конец альбома
function createPhoto({ album_id, filename, caption, sort_order }) {
  if (sort_order === undefined) {
    const row = db
      .prepare('SELECT MAX(sort_order) AS max FROM photos WHERE album_id = ?')
      .get(album_id);
    sort_order = (row.max || 0) + 1;
  }
  const result = db
    .prepare('INSERT INTO photos (album_id, filename, caption, sort_order) VALUES (?, ?, ?, ?)')
    .run(album_id, filename, caption, sort_order);
  return getPhoto(result.lastInsertRowid);
}

// UPDATE: меняем sort_order
function updateSortOrder(id, sortOrder) {
  db.prepare('UPDATE photos SET sort_order = ? WHERE id = ?').run(sortOrder, id);
  return getPhoto(id); // undefined, если такого фото нет
}

// DELETE: удаляем фото и перенумеровываем оставшиеся в альбоме: 1, 2, 3...
// Всё в одной транзакции: либо выполнится целиком, либо не изменится ничего
function deletePhoto(id) {
  const photo = getPhoto(id);
  if (!photo) return false;

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM photos WHERE id = ?').run(id);

    const update = db.prepare('UPDATE photos SET sort_order = ? WHERE id = ?');
    getPhotos(photo.album_id).forEach((p, index) => update.run(index + 1, p.id));

    db.exec('COMMIT'); // сохранить изменения
  } catch (err) {
    db.exec('ROLLBACK'); // откатить изменения
    throw err;
  }
  return true;
}

// Тестовые данные, если таблица пустая
if (getPhotos().length === 0) {
  createPhoto({ album_id: 1, filename: 'sea.jpg', caption: 'Море' });
  createPhoto({ album_id: 1, filename: 'beach.jpg', caption: 'Пляж' });
  createPhoto({ album_id: 2, filename: 'forest.jpg', caption: 'Лес' });
  createPhoto({ album_id: 2, filename: 'river.jpg', caption: 'Река' });
  createPhoto({ album_id: 2, filename: 'mountain.jpg', caption: 'Горы' });
}

module.exports = { getPhotos, createPhoto, updateSortOrder, deletePhoto };
