/**
 * Remote XML Server
 * Exposes XML files in the /data directory over HTTP.
 *
 * Routes:
 *   GET /files          - list all XML files with metadata
 *   GET /files/:name    - return a specific XML file
 */

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');

app.get('/files', (req, res) => {
  const files = fs.readdirSync(DATA_DIR)
    .filter(f => f.endsWith('.xml'))
    .map(f => {
      const stat = fs.statSync(path.join(DATA_DIR, f));
      return { name: f, size: stat.size, modified: stat.mtime };
    });
  res.json({ files });
});

app.get('/files/:filename', (req, res) => {
  const { filename } = req.params;

  // Guard against directory traversal
  if (filename.includes('..') || filename.includes('/') || !filename.endsWith('.xml')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.setHeader('Content-Type', 'application/xml');
  res.sendFile(filePath);
});

app.listen(PORT, () => {
  console.log(`XML server listening on http://localhost:${PORT}`);
  console.log(`Serving XML files from: ${DATA_DIR}`);
});
