const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const fs = require('fs-extra');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
const UPLOADS_DIR = path.join(__dirname, '../../uploads');

fs.ensureDirSync(DATA_DIR);
fs.ensureDirSync(UPLOADS_DIR);

const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

function readProjects() {
  if (!fs.existsSync(PROJECTS_FILE)) {
    return [];
  }
  const content = fs.readFileSync(PROJECTS_FILE, 'utf-8');
  return JSON.parse(content || '[]');
}

function writeProjects(projects) {
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2));
}

router.get('/', (req, res) => {
  try {
    const projects = readProjects();
    res.json(projects);
  } catch (error) {
    console.error('Error reading projects:', error);
    res.status(500).json({ error: 'Failed to read projects' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const projects = readProjects();
    const project = projects.find(p => p.id === req.params.id);
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json(project);
  } catch (error) {
    console.error('Error reading project:', error);
    res.status(500).json({ error: 'Failed to read project' });
  }
});

router.post('/', (req, res) => {
  try {
    const { name } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Project name is required' });
    }
    
    const projects = readProjects();
    const newProject = {
      id: uuidv4(),
      name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      panes: []
    };
    
    projects.push(newProject);
    writeProjects(projects);
    
    const projectDir = path.join(UPLOADS_DIR, newProject.id);
    fs.ensureDirSync(projectDir);
    
    res.status(201).json(newProject);
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

router.put('/:id', (req, res) => {
  try {
    const projects = readProjects();
    const index = projects.findIndex(p => p.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    projects[index] = {
      ...projects[index],
      ...req.body,
      updatedAt: new Date().toISOString()
    };
    
    writeProjects(projects);
    res.json(projects[index]);
  } catch (error) {
    console.error('Error updating project:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const projects = readProjects();
    const index = projects.findIndex(p => p.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    const projectId = req.params.id;
    projects.splice(index, 1);
    writeProjects(projects);
    
    const projectDir = path.join(UPLOADS_DIR, projectId);
    if (fs.existsSync(projectDir)) {
      fs.removeSync(projectDir);
    }
    
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting project:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

router.post('/:id/duplicate', (req, res) => {
  try {
    const projects = readProjects();
    const originalProject = projects.find(p => p.id === req.params.id);
    
    if (!originalProject) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    const newName = `${originalProject.name} (Copy)`;
    const newProject = {
      id: uuidv4(),
      name: newName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      panes: JSON.parse(JSON.stringify(originalProject.panes || []))
    };
    
    projects.push(newProject);
    writeProjects(projects);
    
    const originalDir = path.join(UPLOADS_DIR, originalProject.id);
    const newDir = path.join(UPLOADS_DIR, newProject.id);
    
    if (fs.existsSync(originalDir)) {
      fs.copySync(originalDir, newDir);
    }
    
    res.status(201).json(newProject);
  } catch (error) {
    console.error('Error duplicating project:', error);
    res.status(500).json({ error: 'Failed to duplicate project' });
  }
});

module.exports = router;
