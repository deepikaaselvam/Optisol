const express = require('express');
const Job = require('../models/Job');
const jwt = require('jsonwebtoken');

const router = express.Router();

// Middleware to verify token
function auth(req, res, next) {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ msg: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    res.status(400).json({ msg: 'Token is not valid' });
  }
}

// Helper: Validate job input
function validateJobInput({ title, description, company, location }) {
  if (!title || !description || !company || !location) {
    return 'Title, description, company, and location are required.';
  }
  return null;
}
// Helper: Require company role
function requireCompanyRole(req, res, next) {
  if (req.user.role !== 'company') {
    return res.status(403).json({ msg: 'Access denied: company role required.' });
  }
  next();
}

// Create Job
router.post('/', auth, requireCompanyRole, async (req, res) => {
  try {
    const { title, description, company, location, salary } = req.body;
    const validationError = validateJobInput({ title, description, company, location });
    if (validationError) {
      return res.status(400).json({ msg: validationError });
    }
    const job = new Job({
      title,
      description,
      company,
      location,
      salary,
      user: req.user.id,
    });
    await job.save();
    res.json(job);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get all jobs
router.get('/', async (req, res) => {
  try {
    const jobs = await Job.find().populate('user', 'name email');
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get single job
router.get('/:id', async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate('user', 'name email');
    if (!job) return res.status(404).json({ msg: 'Job not found' });
    res.json(job);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Update job
router.put('/:id', auth, requireCompanyRole, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ msg: 'Job not found' });
    if (job.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }
    const { title, description, company, location, salary } = req.body;
    const validationError = validateJobInput({ title: title || job.title, description: description || job.description, company: company || job.company, location: location || job.location });
    if (validationError) {
      return res.status(400).json({ msg: validationError });
    }
    job.title = title || job.title;
    job.description = description || job.description;
    job.company = company || job.company;
    job.location = location || job.location;
    job.salary = salary || job.salary;
    await job.save();
    res.json(job);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Delete job
router.delete('/:id', auth, requireCompanyRole, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ msg: 'Job not found' });
    if (job.user.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'User not authorized' });
    }
    await job.remove();
    res.json({ msg: 'Job removed' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
