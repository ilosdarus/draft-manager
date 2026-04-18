const express = require('express');
const router = express.Router();
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs-extra');
const path = require('path');
const { exec } = require('child_process');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');

fs.ensureDirSync(UPLOADS_DIR);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const projectId = req.params.projectId || 'default';
    const projectDir = path.join(UPLOADS_DIR, projectId);
    fs.ensureDirSync(projectDir);
    cb(null, projectDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    const uniqueName = `${name}_${uuidv4()}${ext}`;
    cb(null, uniqueName);
  }
});

const upload = multer({ storage });

router.post('/upload/:projectId', upload.array('files'), (req, res) => {
  try {
    const files = req.files.map(file => ({
      id: uuidv4(),
      originalName: file.originalname,
      filename: file.filename,
      path: `/uploads/${req.params.projectId}/${file.filename}`,
      size: file.size,
      mimetype: file.mimetype,
      uploadedAt: new Date().toISOString()
    }));
    
    res.json(files);
  } catch (error) {
    console.error('Error uploading files:', error);
    res.status(500).json({ error: 'Failed to upload files' });
  }
});

router.get('/list/:projectId', (req, res) => {
  try {
    const projectId = req.params.projectId;
    const projectDir = path.join(UPLOADS_DIR, projectId);
    
    if (!fs.existsSync(projectDir)) {
      return res.json([]);
    }
    
    const files = fs.readdirSync(projectDir).map(filename => {
      const filePath = path.join(projectDir, filename);
      const stats = fs.statSync(filePath);
      return {
        id: uuidv4(),
        filename,
        path: `/uploads/${projectId}/${filename}`,
        size: stats.size,
        uploadedAt: stats.mtime.toISOString()
      };
    });
    
    res.json(files);
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({ error: 'Failed to list files' });
  }
});

router.delete('/:projectId/:filename', (req, res) => {
  try {
    const { projectId, filename } = req.params;
    const filePath = path.join(UPLOADS_DIR, projectId, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    fs.removeSync(filePath);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

router.post('/rename/:projectId/:filename', (req, res) => {
  try {
    const { projectId, filename } = req.params;
    const { newName } = req.body;
    
    if (!newName) {
      return res.status(400).json({ error: 'New name is required' });
    }
    
    const oldPath = path.join(UPLOADS_DIR, projectId, filename);
    const ext = path.extname(filename);
    const newFilename = `${path.basename(newName, ext)}${ext}`;
    const newPath = path.join(UPLOADS_DIR, projectId, newFilename);
    
    if (!fs.existsSync(oldPath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    fs.renameSync(oldPath, newPath);
    
    res.json({
      filename: newFilename,
      path: `/uploads/${projectId}/${newFilename}`
    });
  } catch (error) {
    console.error('Error renaming file:', error);
    res.status(500).json({ error: 'Failed to rename file' });
  }
});

router.post('/open/:projectId/:filename', (req, res) => {
  try {
    const { projectId, filename } = req.params;
    const filePath = path.join(UPLOADS_DIR, projectId, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    const platform = process.platform;
    let command;
    
    if (platform === 'win32') {
      command = `start "" "${filePath}"`;
    } else if (platform === 'darwin') {
      command = `open "${filePath}"`;
    } else {
      command = `xdg-open "${filePath}"`;
    }
    
    exec(command, (error) => {
      if (error) {
        console.error('Error opening file:', error);
        return res.status(500).json({ error: 'Failed to open file' });
      }
      res.json({ success: true });
    });
  } catch (error) {
    console.error('Error opening file:', error);
    res.status(500).json({ error: 'Failed to open file' });
  }
});

router.post('/duplicate/:projectId/:filename', (req, res) => {
  try {
    const { projectId, filename } = req.params;
    const sourcePath = path.join(UPLOADS_DIR, projectId, filename);
    
    if (!fs.existsSync(sourcePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    const ext = path.extname(filename);
    const name = path.basename(filename, ext);
    const newFilename = `${name}_copy_${Date.now()}${ext}`;
    const destPath = path.join(UPLOADS_DIR, projectId, newFilename);
    
    fs.copySync(sourcePath, destPath);
    
    res.json({
      id: uuidv4(),
      filename: newFilename,
      path: `/uploads/${projectId}/${newFilename}`
    });
  } catch (error) {
    console.error('Error duplicating file:', error);
    res.status(500).json({ error: 'Failed to duplicate file' });
  }
});

router.get('/download/:projectId/:filename', (req, res) => {
  try {
    const { projectId, filename } = req.params;
    const filePath = path.join(UPLOADS_DIR, projectId, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    res.download(filePath, filename);
  } catch (error) {
    console.error('Error downloading file:', error);
    res.status(500).json({ error: 'Failed to download file' });
  }
});

module.exports = router;
