const router = require('express').Router();
const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

router.get('/', auth, async (req, res) => {
  try {
    const now = new Date();
    const isAdmin = req.user.role === 'admin';
    const taskFilter = isAdmin ? {} : { assignedTo: req.user._id };

    const [totalTasks, todo, inProgress, done, overdue, totalProjects, totalUsers] = await Promise.all([
      Task.countDocuments(taskFilter),
      Task.countDocuments({ ...taskFilter, status: 'todo' }),
      Task.countDocuments({ ...taskFilter, status: 'in-progress' }),
      Task.countDocuments({ ...taskFilter, status: 'done' }),
      Task.countDocuments({ ...taskFilter, status: { $ne: 'done' }, dueDate: { $lt: now } }),
      isAdmin ? Project.countDocuments() : Project.countDocuments({ $or: [{ owner: req.user._id }, { members: req.user._id }] }),
      isAdmin ? User.countDocuments() : null
    ]);

    const recentTasks = await Task.find(taskFilter)
      .sort({ createdAt: -1 }).limit(5)
      .populate('project', 'name').populate('assignedTo', 'name');

    res.json({ totalTasks, todo, inProgress, done, overdue, totalProjects, totalUsers, recentTasks });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
