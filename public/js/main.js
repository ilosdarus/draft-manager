const API_BASE = 'http://localhost:3000/api';

let currentProject = null;
let panes = [];
let hasUnsavedChanges = false;
let confirmCallback = null;
let renameCallback = null;

const COLORS = {
  low: [
    { name: '低饱和粉', value: 'color-low-1', hex: '#fce7f3' },
    { name: '低饱和黄', value: 'color-low-2', hex: '#fef3c7' },
    { name: '低饱和蓝', value: 'color-low-3', hex: '#dbeafe' },
    { name: '低饱和绿', value: 'color-low-4', hex: '#d1fae5' },
    { name: '低饱和紫', value: 'color-low-5', hex: '#e9d5ff' },
    { name: '低饱和红', value: 'color-low-6', hex: '#fee2e2' }
  ],
  high: [
    { name: '高饱和粉', value: 'color-high-1', hex: '#ec4899' },
    { name: '高饱和黄', value: 'color-high-2', hex: '#f59e0b' },
    { name: '高饱和蓝', value: 'color-high-3', hex: '#3b82f6' },
    { name: '高饱和绿', value: 'color-high-4', hex: '#10b981' },
    { name: '高饱和紫', value: 'color-high-5', hex: '#8b5cf6' },
    { name: '高饱和红', value: 'color-high-6', hex: '#ef4444' }
  ]
};

document.addEventListener('DOMContentLoaded', () => {
  loadProjects();
  
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.color-picker-trigger') && !e.target.closest('.color-picker-dropdown')) {
      document.querySelectorAll('.color-picker-dropdown.show').forEach(el => {
        el.classList.remove('show');
        const cardEl = el.closest('.text-card');
        if (cardEl) cardEl.classList.remove('has-open-picker');
      });
    }
  });
  
  document.getElementById('project-name-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      createProject();
    }
  });
  
  document.getElementById('rename-confirm-btn').addEventListener('click', () => {
    const newName = document.getElementById('rename-input').value.trim();
    if (newName && renameCallback) {
      renameCallback(newName);
      renameCallback = null;
    }
    closeModal('rename-modal');
  });
  
  document.getElementById('rename-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('rename-confirm-btn').click();
    }
  });
});

function generateId() {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

function showProjectList() {
  document.getElementById('project-list-view').classList.add('active');
  document.getElementById('project-detail-view').classList.remove('active');
  document.getElementById('nav-actions').innerHTML = '';
  currentProject = null;
  panes = [];
  hasUnsavedChanges = false;
  loadProjects();
}

function showProjectDetail() {
  document.getElementById('project-list-view').classList.remove('active');
  document.getElementById('project-detail-view').classList.add('active');
}

async function fetchAPI(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  
  if (!response.ok && response.status !== 204) {
    throw new Error(`API Error: ${response.status}`);
  }
  
  if (response.status === 204) {
    return null;
  }
  
  return response.json();
}

async function loadProjects() {
  try {
    const projects = await fetchAPI(`${API_BASE}/projects`);
    renderProjects(projects);
  } catch (error) {
    console.error('Error loading projects:', error);
    showToast('加载项目失败', 'error');
  }
}

function renderProjects(projects) {
  const grid = document.getElementById('projects-grid');
  
  if (projects.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📁</div>
        <h3>还没有项目</h3>
        <p>创建你的第一个项目开始吧</p>
      </div>
    `;
    return;
  }
  
  grid.innerHTML = projects.map(project => `
    <div class="project-card" onclick="openProject('${project.id}')">
      <div class="project-card-header">
        <div>
          <div class="project-card-title">${escapeHtml(project.name)}</div>
          <div class="project-card-id">${project.id.substring(0, 8)}...</div>
        </div>
        <div class="project-card-actions">
          <button class="card-action-btn" title="复制项目" onclick="event.stopPropagation(); duplicateProject('${project.id}')">📋</button>
          <button class="card-action-btn danger" title="删除项目" onclick="event.stopPropagation(); deleteProject('${project.id}', '${escapeHtml(project.name)}')">🗑️</button>
        </div>
      </div>
      <div class="project-card-meta">
        <span>创建于 ${formatDate(project.createdAt)}</span>
        <span>${project.panes ? project.panes.length : 0} 个窗格</span>
      </div>
    </div>
  `).join('');
}

function openCreateProjectModal() {
  const modal = document.getElementById('create-project-modal');
  const input = document.getElementById('project-name-input');
  modal.classList.add('active');
  input.value = '';
  setTimeout(() => input.focus(), 100);
}

async function createProject() {
  const name = document.getElementById('project-name-input').value.trim();
  
  if (!name) {
    showToast('请输入项目名称', 'warning');
    return;
  }
  
  try {
    const project = await fetchAPI(`${API_BASE}/projects`, {
      method: 'POST',
      body: JSON.stringify({ name })
    });
    
    closeModal('create-project-modal');
    loadProjects();
    showToast('项目创建成功', 'success');
  } catch (error) {
    console.error('Error creating project:', error);
    showToast('创建项目失败', 'error');
  }
}

async function duplicateProject(projectId) {
  try {
    const newProject = await fetchAPI(`${API_BASE}/projects/${projectId}/duplicate`, {
      method: 'POST'
    });
    
    loadProjects();
    showToast('项目复制成功', 'success');
  } catch (error) {
    console.error('Error duplicating project:', error);
    showToast('复制项目失败', 'error');
  }
}

function deleteProject(projectId, projectName) {
  showConfirm(
    '确认删除项目',
    `确定要删除项目"${projectName}"吗？此操作将永久删除项目及其所有数据，无法撤销。`,
    async () => {
      try {
        await fetchAPI(`${API_BASE}/projects/${projectId}`, {
          method: 'DELETE'
        });
        
        loadProjects();
        showToast('项目已删除', 'success');
      } catch (error) {
        console.error('Error deleting project:', error);
        showToast('删除项目失败', 'error');
      }
    }
  );
}

async function openProject(projectId) {
  try {
    const project = await fetchAPI(`${API_BASE}/projects/${projectId}`);
    currentProject = project;
    panes = project.panes || [];
    hasUnsavedChanges = false;
    
    renderProjectHeader();
    renderPanes();
    showProjectDetail();
  } catch (error) {
    console.error('Error opening project:', error);
    showToast('打开项目失败', 'error');
  }
}

function renderProjectHeader() {
  const header = document.getElementById('project-header');
  header.innerHTML = `
    <div class="project-info">
      <button class="back-btn" onclick="checkUnsavedAndBack()" title="返回">←</button>
      <div>
        <div class="project-title">${escapeHtml(currentProject.name)}</div>
        <div class="project-id-badge">${currentProject.id.substring(0, 12)}</div>
      </div>
    </div>
    <div class="nav-actions">
      <div class="save-status ${hasUnsavedChanges ? 'unsaved' : 'saved'}">
        <span class="save-dot"></span>
        <span>${hasUnsavedChanges ? '未保存' : '已保存'}</span>
      </div>
      <button class="btn btn-primary btn-sm" onclick="saveProject()" ${!hasUnsavedChanges ? 'disabled' : ''}>
        💾 保存
      </button>
    </div>
  `;
}

async function checkUnsavedAndBack() {
  if (hasUnsavedChanges) {
    showConfirm(
      '未保存的更改',
      '您有未保存的更改。确定要返回项目列表吗？未保存的更改将会丢失。',
      () => {
        showProjectList();
      },
      {
        confirmText: '放弃更改',
        cancelText: '继续编辑'
      }
    );
  } else {
    showProjectList();
  }
}

async function saveProject() {
  if (!currentProject) return;
  
  try {
    await fetchAPI(`${API_BASE}/projects/${currentProject.id}`, {
      method: 'PUT',
      body: JSON.stringify({ panes })
    });
    
    hasUnsavedChanges = false;
    renderProjectHeader();
    showToast('保存成功', 'success');
  } catch (error) {
    console.error('Error saving project:', error);
    showToast('保存失败', 'error');
  }
}

function markUnsaved() {
  hasUnsavedChanges = true;
  renderProjectHeader();
}

function openAddPaneModal() {
  document.getElementById('add-pane-modal').classList.add('active');
}

function addPane(type) {
  closeModal('add-pane-modal');
  
  const pane = {
    id: generateId(),
    type,
    name: getPaneDefaultName(type),
    width: 400,
    data: getPaneDefaultData(type)
  };
  
  panes.push(pane);
  markUnsaved();
  renderPanes();
}

function getPaneDefaultName(type) {
  switch (type) {
    case 'image': return '图片窗格';
    case 'text': return '文本窗格';
    case 'file': return '文件窗格';
    default: return '新窗格';
  }
}

function getPaneDefaultData(type) {
  switch (type) {
    case 'image': return { images: [] };
    case 'text': return { cards: [] };
    case 'file': return { files: [] };
    default: return {};
  }
}

function deletePane(paneId) {
  const pane = panes.find(p => p.id === paneId);
  if (!pane) return;
  
  showConfirm(
    '确认删除窗格',
    `确定要删除"${pane.name}"吗？窗格内的所有内容都将被删除。`,
    () => {
      panes = panes.filter(p => p.id !== paneId);
      markUnsaved();
      renderPanes();
    }
  );
}

function renamePane(paneId) {
  const pane = panes.find(p => p.id === paneId);
  if (!pane) return;
  
  const titleEl = document.querySelector(`#pane-${paneId} .pane-name`);
  const currentName = pane.name;
  
  titleEl.innerHTML = `
    <input type="text" class="rename-input" value="${escapeHtml(currentName)}" 
           onkeypress="handlePaneRenameKeypress(event, '${paneId}')"
           onblur="finishPaneRename('${paneId}')">
  `;
  
  const input = titleEl.querySelector('input');
  input.focus();
  input.select();
}

function handlePaneRenameKeypress(event, paneId) {
  if (event.key === 'Enter') {
    finishPaneRename(paneId);
  } else if (event.key === 'Escape') {
    renderPanes();
  }
}

function finishPaneRename(paneId) {
  const pane = panes.find(p => p.id === paneId);
  const input = document.querySelector(`#pane-${paneId} .rename-input`);
  
  if (!pane || !input) return;
  
  const newName = input.value.trim();
  if (newName && newName !== pane.name) {
    pane.name = newName;
    markUnsaved();
  }
  
  renderPanes();
}

function renderPanes() {
  const container = document.getElementById('panes-container');
  
  if (panes.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="width: 100%;">
        <div class="empty-icon">📐</div>
        <h3>还没有窗格</h3>
        <p>点击右下角的 + 按钮添加第一个窗格</p>
      </div>
    `;
    return;
  }
  
  container.innerHTML = panes.map(pane => renderPane(pane)).join('');
  
  panes.forEach(pane => {
    setupPaneInteractions(pane.id);
  });
  
  setupPaneDragSorting();
}

let draggedPaneId = null;
let dragOverPaneId = null;

function setupPaneDragSorting() {
  const allPanes = document.querySelectorAll('.pane');
  
  allPanes.forEach(pane => {
    const paneId = pane.dataset.paneId;
    const header = pane.querySelector('.pane-header');
    
    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('.pane-btn') || e.target.closest('.resize-handle')) {
        return;
      }
    });
    
    pane.addEventListener('dragstart', (e) => {
      if (e.target.closest('.resize-handle') || 
          e.target.closest('button') || 
          e.target.closest('input') || 
          e.target.closest('textarea')) {
        e.preventDefault();
        return;
      }
      
      draggedPaneId = paneId;
      pane.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', paneId);
    });
    
    pane.addEventListener('dragenter', (e) => {
      e.preventDefault();
      if (draggedPaneId && draggedPaneId !== paneId) {
        dragOverPaneId = paneId;
        pane.classList.add('drag-over');
      }
    });
    
    pane.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    
    pane.addEventListener('dragleave', (e) => {
      const rect = pane.getBoundingClientRect();
      const x = e.clientX;
      const y = e.clientY;
      
      if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) {
        pane.classList.remove('drag-over');
        if (dragOverPaneId === paneId) {
          dragOverPaneId = null;
        }
      }
    });
    
    pane.addEventListener('drop', (e) => {
      e.preventDefault();
      pane.classList.remove('drag-over');
      
      if (draggedPaneId && draggedPaneId !== paneId) {
        swapPanes(draggedPaneId, paneId);
      }
      
      dragOverPaneId = null;
    });
    
    pane.addEventListener('dragend', () => {
      pane.classList.remove('dragging');
      document.querySelectorAll('.pane.drag-over').forEach(p => {
        p.classList.remove('drag-over');
      });
      draggedPaneId = null;
      dragOverPaneId = null;
    });
  });
}

function swapPanes(paneId1, paneId2) {
  const index1 = panes.findIndex(p => p.id === paneId1);
  const index2 = panes.findIndex(p => p.id === paneId2);
  
  if (index1 !== -1 && index2 !== -1 && index1 !== index2) {
    const [pane1] = panes.splice(index1, 1);
    panes.splice(index2, 0, pane1);
    
    markUnsaved();
    renderPanes();
  }
}

function renderPane(pane) {
  let content = '';
  
  switch (pane.type) {
    case 'image':
      content = renderImagePane(pane);
      break;
    case 'text':
      content = renderTextPane(pane);
      break;
    case 'file':
      content = renderFilePane(pane);
      break;
  }
  
  const icon = {
    image: '🖼️',
    text: '📝',
    file: '📄'
  }[pane.type];
  
  return `
    <div class="pane" id="pane-${pane.id}" style="width: ${pane.width}px;" 
         draggable="true" data-pane-id="${pane.id}">
      <div class="resize-handle" data-pane-id="${pane.id}"></div>
      <div class="pane-header">
        <div class="pane-title">
          <span class="pane-icon">${icon}</span>
          <span class="pane-name">${escapeHtml(pane.name)}</span>
        </div>
        <div class="pane-actions">
          <button class="pane-btn" title="重命名" onclick="renamePane('${pane.id}')">✏️</button>
          <button class="pane-btn danger" title="删除窗格" onclick="deletePane('${pane.id}')">✕</button>
        </div>
      </div>
      <div class="pane-content">
        ${content}
      </div>
    </div>
  `;
}

function renderImagePane(pane) {
  const images = pane.data.images || [];
  
  const imagesHtml = images.map(img => `
    <div class="image-item" onclick="previewImage('${pane.id}', '${img.id}')">
      <img src="${img.path}" alt="${escapeHtml(img.name)}" loading="lazy">
      <div class="image-overlay">
        <div class="image-name">${escapeHtml(img.name)}</div>
        <div class="image-actions">
          <button class="image-action-btn" title="重命名" onclick="event.stopPropagation(); renameImage('${pane.id}', '${img.id}')">✏️</button>
          <button class="image-action-btn" title="删除" onclick="event.stopPropagation(); deleteImage('${pane.id}', '${img.id}')">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
  
  return `
    <div class="drop-zone" id="dropzone-${pane.id}" 
         ondragover="handleDragOver(event, '${pane.id}')"
         ondragleave="handleDragLeave(event, '${pane.id}')"
         ondrop="handleImageDrop(event, '${pane.id}')"
         onclick="document.getElementById('file-input-${pane.id}').click()">
      <div class="drop-zone-icon">📥</div>
      <div class="drop-zone-text">拖拽图片到这里或点击上传</div>
      <div class="drop-zone-hint">支持 JPG, PNG, GIF, WebP 等格式</div>
      <input type="file" id="file-input-${pane.id}" class="hidden-input" 
             accept="image/*" multiple
             onchange="handleImageFileSelect(event, '${pane.id}')">
    </div>
    ${images.length > 0 ? `<div class="images-grid">${imagesHtml}</div>` : ''}
  `;
}

function renderTextPane(pane) {
  const cards = pane.data.cards || [];
  
  const cardsHtml = cards.map(card => {
    const isTextarea = card.type === 'textarea';
    return `
      <div class="text-card ${card.color || ''}" data-card-id="${card.id}" data-pane-id="${pane.id}">
        <div class="card-header">
          <div class="card-title" 
               onclick="startEditCardTitle('${pane.id}', '${card.id}')"
               title="点击重命名">${escapeHtml(card.title || '未命名')}</div>
          <div class="card-actions">
            <div class="color-picker-trigger" style="position: relative;">
              <button class="pane-btn" title="选择颜色" onclick="toggleColorPicker('${pane.id}', '${card.id}')">🎨</button>
              <div class="color-picker-dropdown" id="color-picker-${pane.id}-${card.id}">
                <div class="color-section-title">低饱和度</div>
                <div class="color-options">
                  ${COLORS.low.map(c => `
                    <div class="color-option ${card.color === c.value ? 'selected' : ''}" 
                         style="background: ${c.hex};"
                         onclick="selectCardColor('${pane.id}', '${card.id}', '${c.value}')"
                         title="${c.name}"></div>
                  `).join('')}
                </div>
                <div class="color-section-title">高饱和度</div>
                <div class="color-options">
                  ${COLORS.high.map(c => `
                    <div class="color-option ${card.color === c.value ? 'selected' : ''}" 
                         style="background: ${c.hex};"
                         onclick="selectCardColor('${pane.id}', '${card.id}', '${c.value}')"
                         title="${c.name}"></div>
                  `).join('')}
                </div>
              </div>
            </div>
            <button class="pane-btn danger" title="删除卡片" onclick="deleteCard('${pane.id}', '${card.id}')">✕</button>
          </div>
        </div>
        <div class="card-content">
          ${isTextarea ? 
            `<textarea class="card-textarea" placeholder="输入文本..." 
                       oninput="updateCardContent('${pane.id}', '${card.id}', this.value)">${escapeHtml(card.content || '')}</textarea>` :
            `<input type="text" class="card-text-input" placeholder="输入文本..." 
                    value="${escapeHtml(card.content || '')}"
                    oninput="updateCardContent('${pane.id}', '${card.id}', this.value)">`
          }
        </div>
      </div>
    `;
  }).join('');
  
  return `
    <div class="text-pane-header">
      <div class="text-pane-tools">
        <button class="btn btn-secondary btn-sm" onclick="addCard('${pane.id}', 'text')">
          <span class="btn-icon">➕</span>
          文本框
        </button>
        <button class="btn btn-secondary btn-sm" onclick="addCard('${pane.id}', 'textarea')">
          <span class="btn-icon">📝</span>
          文本域
        </button>
      </div>
    </div>
    <div class="cards-container">
      ${cardsHtml}
    </div>
  `;
}

function renderFilePane(pane) {
  const files = pane.data.files || [];
  
  const filesHtml = files.map(file => {
    const icon = getFileIcon(file.name);
    return `
      <div class="file-item">
        <div class="file-icon">${icon}</div>
        <div class="file-info">
          <div class="file-name" onclick="renameFile('${pane.id}', '${file.id}')" title="点击重命名">${escapeHtml(file.name)}</div>
          <div class="file-size">${formatFileSize(file.size)}</div>
        </div>
        <div class="file-actions">
          <button class="file-action-btn" title="复制" onclick="duplicateFile('${pane.id}', '${file.id}')">📋</button>
          <button class="file-action-btn open" title="打开" onclick="openFile('${pane.id}', '${file.id}')">📂</button>
          <button class="file-action-btn download" title="下载" onclick="downloadFile('${pane.id}', '${file.id}')">⬇️</button>
          <button class="file-action-btn danger" title="删除" onclick="deleteFile('${pane.id}', '${file.id}')">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
  
  return `
    <div class="drop-zone" id="file-dropzone-${pane.id}" 
         ondragover="handleDragOver(event, '${pane.id}', 'file')"
         ondragleave="handleDragLeave(event, '${pane.id}', 'file')"
         ondrop="handleFileDrop(event, '${pane.id}')"
         onclick="document.getElementById('file-input-files-${pane.id}').click()">
      <div class="drop-zone-icon">📥</div>
      <div class="drop-zone-text">拖拽文件到这里或点击上传</div>
      <div class="drop-zone-hint">支持任意类型的文件</div>
      <input type="file" id="file-input-files-${pane.id}" class="hidden-input" 
             multiple
             onchange="handleFileSelect(event, '${pane.id}')">
    </div>
    <div class="files-list">
      ${filesHtml}
    </div>
  `;
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const icons = {
    pdf: '📄',
    doc: '📝', docx: '📝',
    xls: '📊', xlsx: '📊',
    ppt: '📽️', pptx: '📽️',
    zip: '📦', rar: '📦', '7z': '📦',
    mp3: '🎵', wav: '🎵', flac: '🎵',
    mp4: '🎬', avi: '🎬', mov: '🎬',
    jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', svg: '🖼️',
    txt: '📃',
    js: '💻', ts: '💻', html: '💻', css: '💻', py: '💻'
  };
  return icons[ext] || '📄';
}

function setupPaneInteractions(paneId) {
  const pane = document.getElementById(`pane-${paneId}`);
  const resizeHandle = pane.querySelector('.resize-handle');
  
  let isResizing = false;
  let startX, startWidth;
  
  resizeHandle.addEventListener('mousedown', (e) => {
    isResizing = true;
    startX = e.clientX;
    startWidth = pane.offsetWidth;
    resizeHandle.classList.add('active');
    e.preventDefault();
  });
  
  document.addEventListener('mousemove', (e) => {
    if (!isResizing) return;
    
    const diff = e.clientX - startX;
    const newWidth = Math.max(300, Math.min(800, startWidth + diff));
    
    const paneData = panes.find(p => p.id === paneId);
    if (paneData) {
      paneData.width = newWidth;
    }
    pane.style.width = newWidth + 'px';
  });
  
  document.addEventListener('mouseup', () => {
    if (isResizing) {
      isResizing = false;
      resizeHandle.classList.remove('active');
      if (paneData) {
        markUnsaved();
      }
    }
  });
}

function handleDragOver(event, paneId, type = 'image') {
  event.preventDefault();
  const zoneId = type === 'file' ? `file-dropzone-${paneId}` : `dropzone-${paneId}`;
  document.getElementById(zoneId).classList.add('drag-over');
}

function handleDragLeave(event, paneId, type = 'image') {
  const zoneId = type === 'file' ? `file-dropzone-${paneId}` : `dropzone-${paneId}`;
  document.getElementById(zoneId).classList.remove('drag-over');
}

async function handleImageDrop(event, paneId) {
  event.preventDefault();
  document.getElementById(`dropzone-${paneId}`).classList.remove('drag-over');
  
  const files = Array.from(event.dataTransfer.files).filter(f => f.type.startsWith('image/'));
  if (files.length === 0) {
    showToast('请上传图片文件', 'warning');
    return;
  }
  
  await uploadImages(paneId, files);
}

async function handleImageFileSelect(event, paneId) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;
  
  await uploadImages(paneId, files);
  event.target.value = '';
}

async function uploadImages(paneId, files) {
  const formData = new FormData();
  files.forEach(f => formData.append('files', f));
  
  try {
    const response = await fetch(`${API_BASE}/files/upload/${currentProject.id}`, {
      method: 'POST',
      body: formData
    });
    
    const uploaded = await response.json();
    
    const pane = panes.find(p => p.id === paneId);
    if (pane) {
      uploaded.forEach(img => {
        pane.data.images.unshift({
          id: generateId(),
          name: img.originalName,
          filename: img.filename,
          path: img.path,
          size: img.size
        });
      });
      markUnsaved();
      renderPanes();
    }
    
    showToast(`成功上传 ${uploaded.length} 张图片`, 'success');
  } catch (error) {
    console.error('Error uploading images:', error);
    showToast('上传失败', 'error');
  }
}

function previewImage(paneId, imageId) {
  const pane = panes.find(p => p.id === paneId);
  const image = pane?.data.images?.find(i => i.id === imageId);
  
  if (!image) return;
  
  document.getElementById('image-preview-title').textContent = image.name;
  document.getElementById('image-preview-img').src = image.path;
  document.getElementById('image-preview-modal').classList.add('active');
}

function showRenameModal(title, currentName, callback) {
  document.getElementById('rename-title').textContent = title;
  document.getElementById('rename-input').value = currentName;
  renameCallback = callback;
  
  document.getElementById('rename-modal').classList.add('active');
  
  setTimeout(() => {
    const input = document.getElementById('rename-input');
    input.focus();
    input.select();
  }, 100);
}

function renameImage(paneId, imageId) {
  const pane = panes.find(p => p.id === paneId);
  const image = pane?.data.images?.find(i => i.id === imageId);
  
  if (!image) return;
  
  showRenameModal('重命名图片', image.name, (newName) => {
    if (newName && newName !== image.name) {
      image.name = newName;
      markUnsaved();
      renderPanes();
    }
  });
}

function deleteImage(paneId, imageId) {
  showConfirm(
    '确认删除图片',
    '确定要删除这张图片吗？',
    () => {
      const pane = panes.find(p => p.id === paneId);
      if (pane && pane.data.images) {
        pane.data.images = pane.data.images.filter(i => i.id !== imageId);
        markUnsaved();
        renderPanes();
      }
    }
  );
}

function addCard(paneId, type) {
  const pane = panes.find(p => p.id === paneId);
  if (!pane) return;
  
  const card = {
    id: generateId(),
    type,
    title: type === 'textarea' ? '新文本域' : '新文本框',
    content: '',
    color: ''
  };
  
  pane.data.cards.unshift(card);
  markUnsaved();
  renderPanes();
  
  setTimeout(() => {
    const cardEl = document.querySelector(`[data-card-id="${card.id}"]`);
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 100);
}

function deleteCard(paneId, cardId) {
  showConfirm(
    '确认删除卡片',
    '确定要删除这个卡片吗？',
    () => {
      const pane = panes.find(p => p.id === paneId);
      if (pane && pane.data.cards) {
        pane.data.cards = pane.data.cards.filter(c => c.id !== cardId);
        markUnsaved();
        renderPanes();
      }
    }
  );
}

function startEditCardTitle(paneId, cardId) {
  const pane = panes.find(p => p.id === paneId);
  const card = pane?.data.cards?.find(c => c.id === cardId);
  
  if (!card) return;
  
  const titleEl = document.querySelector(`[data-card-id="${cardId}"] .card-title`);
  const currentTitle = card.title || '';
  
  titleEl.innerHTML = `
    <input type="text" class="rename-input" value="${escapeHtml(currentTitle)}" 
           onkeypress="handleCardTitleKeypress(event, '${paneId}', '${cardId}')"
           onblur="finishCardTitleEdit('${paneId}', '${cardId}')">
  `;
  
  const input = titleEl.querySelector('input');
  input.focus();
  input.select();
}

function handleCardTitleKeypress(event, paneId, cardId) {
  if (event.key === 'Enter') {
    finishCardTitleEdit(paneId, cardId);
  } else if (event.key === 'Escape') {
    renderPanes();
  }
}

function finishCardTitleEdit(paneId, cardId) {
  const pane = panes.find(p => p.id === paneId);
  const input = document.querySelector(`[data-card-id="${cardId}"] .rename-input`);
  
  if (!pane || !input) return;
  
  const newTitle = input.value.trim();
  const card = pane.data.cards.find(c => c.id === cardId);
  
  if (card && newTitle !== card.title) {
    card.title = newTitle || '未命名';
    markUnsaved();
  }
  
  renderPanes();
}

function toggleColorPicker(paneId, cardId) {
  const picker = document.getElementById(`color-picker-${paneId}-${cardId}`);
  const currentCard = document.querySelector(`[data-pane-id="${paneId}"][data-card-id="${cardId}"]`);
  const isOpening = !picker.classList.contains('show');
  
  document.querySelectorAll('.color-picker-dropdown.show').forEach(el => {
    if (el !== picker) {
      el.classList.remove('show');
      const cardEl = el.closest('.text-card');
      if (cardEl) cardEl.classList.remove('has-open-picker');
    }
  });
  
  if (isOpening) {
    picker.classList.add('show');
    if (currentCard) currentCard.classList.add('has-open-picker');
  } else {
    picker.classList.remove('show');
    if (currentCard) currentCard.classList.remove('has-open-picker');
  }
}

function selectCardColor(paneId, cardId, color) {
  const pane = panes.find(p => p.id === paneId);
  const card = pane?.data.cards?.find(c => c.id === cardId);
  
  if (!card) return;
  
  card.color = color;
  markUnsaved();
  renderPanes();
}

function updateCardContent(paneId, cardId, content) {
  const pane = panes.find(p => p.id === paneId);
  const card = pane?.data.cards?.find(c => c.id === cardId);
  
  if (!card) return;
  
  card.content = content;
  markUnsaved();
}

async function handleFileDrop(event, paneId) {
  event.preventDefault();
  document.getElementById(`file-dropzone-${paneId}`).classList.remove('drag-over');
  
  const files = Array.from(event.dataTransfer.files);
  if (files.length === 0) return;
  
  await uploadFiles(paneId, files);
}

async function handleFileSelect(event, paneId) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;
  
  await uploadFiles(paneId, files);
  event.target.value = '';
}

async function uploadFiles(paneId, files) {
  const formData = new FormData();
  files.forEach(f => formData.append('files', f));
  
  try {
    const response = await fetch(`${API_BASE}/files/upload/${currentProject.id}`, {
      method: 'POST',
      body: formData
    });
    
    const uploaded = await response.json();
    
    const pane = panes.find(p => p.id === paneId);
    if (pane) {
      uploaded.forEach(file => {
        pane.data.files.unshift({
          id: generateId(),
          name: file.originalName,
          filename: file.filename,
          path: file.path,
          size: file.size
        });
      });
      markUnsaved();
      renderPanes();
    }
    
    showToast(`成功上传 ${uploaded.length} 个文件`, 'success');
  } catch (error) {
    console.error('Error uploading files:', error);
    showToast('上传失败', 'error');
  }
}

function renameFile(paneId, fileId) {
  const pane = panes.find(p => p.id === paneId);
  const file = pane?.data.files?.find(f => f.id === fileId);
  
  if (!file) return;
  
  showRenameModal('重命名文件', file.name, (newName) => {
    if (newName && newName !== file.name) {
      file.name = newName;
      markUnsaved();
      renderPanes();
    }
  });
}

async function duplicateFile(paneId, fileId) {
  const pane = panes.find(p => p.id === paneId);
  const file = pane?.data.files?.find(f => f.id === fileId);
  
  if (!file) return;
  
  try {
    const result = await fetchAPI(`${API_BASE}/files/duplicate/${currentProject.id}/${file.filename}`, {
      method: 'POST'
    });
    
    const newFile = {
      id: generateId(),
      name: result.filename,
      filename: result.filename,
      path: result.path,
      size: file.size
    };
    
    const index = pane.data.files.findIndex(f => f.id === fileId);
    pane.data.files.splice(index, 0, newFile);
    markUnsaved();
    renderPanes();
    
    showToast('文件已复制', 'success');
  } catch (error) {
    console.error('Error duplicating file:', error);
    showToast('复制失败', 'error');
  }
}

async function openFile(paneId, fileId) {
  const pane = panes.find(p => p.id === paneId);
  const file = pane?.data.files?.find(f => f.id === fileId);
  
  if (!file) return;
  
  try {
    await fetchAPI(`${API_BASE}/files/open/${currentProject.id}/${file.filename}`, {
      method: 'POST'
    });
    showToast('正在打开文件...', 'info');
  } catch (error) {
    console.error('Error opening file:', error);
    showToast('打开文件失败', 'error');
  }
}

function downloadFile(paneId, fileId) {
  const pane = panes.find(p => p.id === paneId);
  const file = pane?.data.files?.find(f => f.id === fileId);
  
  if (!file) return;
  
  const a = document.createElement('a');
  a.href = `${API_BASE}/files/download/${currentProject.id}/${file.filename}`;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  
  showToast('开始下载', 'info');
}

function deleteFile(paneId, fileId) {
  showConfirm(
    '确认删除文件',
    '确定要删除这个文件吗？',
    () => {
      const pane = panes.find(p => p.id === paneId);
      if (pane && pane.data.files) {
        pane.data.files = pane.data.files.filter(f => f.id !== fileId);
        markUnsaved();
        renderPanes();
      }
    }
  );
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

function showConfirm(title, message, callback, options = {}) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  confirmCallback = callback;
  
  const confirmBtn = document.getElementById('confirm-button');
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  
  confirmBtn.textContent = options.confirmText || '确认删除';
  cancelBtn.textContent = options.cancelText || '取消';
  
  confirmBtn.onclick = () => {
    closeModal('confirm-modal');
    if (confirmCallback) {
      confirmCallback();
      confirmCallback = null;
    }
  };
  
  document.getElementById('confirm-modal').classList.add('active');
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%) translateY(100px);
    padding: 12px 24px;
    background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#3b82f6'};
    color: white;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    z-index: 2000;
    box-shadow: 0 10px 25px rgba(0,0,0,0.2);
    transition: transform 300ms ease;
  `;
  
  document.body.appendChild(toast);
  
  requestAnimationFrame(() => {
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });
  
  setTimeout(() => {
    toast.style.transform = 'translateX(-50%) translateY(100px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
