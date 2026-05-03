const router = require('express').Router();
const Task = require('../models/Task');
const Project = require('../models/Project');
const { auth, adminOnly } = require('../middleware/auth');

const canAccessProject = async (user, projectId) => {
  if (user.role === 'admin') return true;
  const p = await Project.findById(projectId);
  return p && (p.owner.equals(user._id) || p.members.some(m => m.equals(user._id)));
};

router.get('/', auth, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { assignedTo: req.user._id };
    const tasks = await Task.find(filter)
      .populate('project', 'name')
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name');
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/project/:projectId', auth, async (req, res) => {
  try {
    if (!(await canAccessProject(req.user, req.params.projectId)))
      return res.status(403).json({ message: 'Access denied' });
    const tasks = await Task.find({ project: req.params.projectId })
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name');
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const { title, description, status, priority, dueDate, project, assignedTo } = req.body;
    if (!title || !project) return res.status(400).json({ message: 'Title and project required' });
    const task = await Task.create({ title, description, status, priority, dueDate, project, assignedTo, createdBy: req.user._id });
    res.status(201).json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    // Members can only update status of their own tasks
    if (req.user.role !== 'admin') {
      if (!task.assignedTo?.equals(req.user._id)) return res.status(403).json({ message: 'Access denied' });
      const { status } = req.body;
      task.status = status || task.status;
    } else {
      Object.assign(task, req.body);
    }
    await task.save();
    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
