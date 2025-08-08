require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
});

// Middleware to verify JWT 
function auth(req, res, next) {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ msg: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    
    // Ensure email field exists (fallback for older tokens)
    if (!req.user.email) {
      console.log('JWT token missing email field, fetching from database...');
      // We'll handle this in the individual endpoints by fetching user data
    }
    
    next();
  } catch (e) {
    console.error('JWT verification error:', e);
    res.status(400).json({ msg: 'Token is not valid' });
  }
}

// Register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ msg: 'Please enter all fields' });
  try {
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length > 0) return res.status(400).json({ msg: 'User already exists' });
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [
      name, email, hashedPassword, role || 'jobseeker'
    ]);
    res.json({ msg: 'Registration successful' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ msg: 'Please enter all fields' });
  try {
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) return res.status(400).json({ msg: 'User does not exist' });
    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, role: user.role, name: user.name, email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Create Job (company only)
app.post('/api/jobs', auth, async (req, res) => {
  if (req.user.role !== 'company') return res.status(403).json({ msg: 'Access denied: company role required.' });
  const { title, description, company, location, salary } = req.body;
  if (!title || !description || !company || !location) return res.status(400).json({ msg: 'All fields except salary are required.' });
  try {
    await pool.query(
      'INSERT INTO jobs (title, description, company, location, salary, user_id) VALUES (?, ?, ?, ?, ?, ?)',
      [title, description, company, location, salary, req.user.id]
    );
    res.json({ msg: 'Job posted!' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get all jobs
app.get('/api/jobs', async (req, res) => {
  try {
    const [jobs] = await pool.query('SELECT jobs.*, users.name as poster_name, users.email as poster_email FROM jobs LEFT JOIN users ON jobs.user_id = users.id');
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get single job
app.get('/api/jobs/:id', async (req, res) => {
  try {
    const [jobs] = await pool.query('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    if (jobs.length === 0) return res.status(404).json({ msg: 'Job not found' });
    res.json(jobs[0]);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Update job (company only)
app.put('/api/jobs/:id', auth, async (req, res) => {
  if (req.user.role !== 'company') return res.status(403).json({ msg: 'Access denied: company role required.' });
  const { title, description, company, location, salary } = req.body;
  try {
    const [jobs] = await pool.query('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    if (jobs.length === 0) return res.status(404).json({ msg: 'Job not found' });
    if (jobs[0].user_id !== req.user.id) return res.status(401).json({ msg: 'User not authorized' });
    await pool.query(
      'UPDATE jobs SET title=?, description=?, company=?, location=?, salary=? WHERE id=?',
      [title, description, company, location, salary, req.params.id]
    );
    res.json({ msg: 'Job updated!' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Delete job (company only)
app.delete('/api/jobs/:id', auth, async (req, res) => {
  if (req.user.role !== 'company') return res.status(403).json({ msg: 'Access denied: company role required.' });
  try {
    const [jobs] = await pool.query('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    if (jobs.length === 0) return res.status(404).json({ msg: 'Job not found' });
    if (jobs[0].user_id !== req.user.id) return res.status(401).json({ msg: 'User not authorized' });
    await pool.query('DELETE FROM jobs WHERE id = ?', [req.params.id]);
    res.json({ msg: 'Job removed' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Delete user by email (admin only or self-delete)
app.delete('/api/users/:email', auth, async (req, res) => {
  try {
    const { email } = req.params;
    console.log("Delete user Request");
    
    // Decode the email if it's URL encoded
    const decodedEmail = decodeURIComponent(email);
    
    // Get current user's email if not in token
    let currentUserEmail = req.user.email;
    if (!currentUserEmail) {
      const [currentUsers] = await pool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
      if (currentUsers.length > 0) {
        currentUserEmail = currentUsers[0].email;
      } else {
        return res.status(401).json({ msg: 'User not found' });
      }
    }
    
    console.log('Delete user request:', { 
      requestedEmail: decodedEmail, 
      currentUser: currentUserEmail, 
      currentUserRole: req.user.role,
      tokenUser: req.user
    });
    
    // Check if user exists
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [decodedEmail]);
    if (users.length === 0) return res.status(404).json({ msg: 'User not found' });
    
    const userToDelete = users[0];
    
    // Allow deletion if: user is deleting themselves OR user is admin/company
    if (currentUserEmail !== decodedEmail && req.user.role !== 'company') {
      return res.status(403).json({ msg: 'Access denied: You can only delete your own account or need company privileges' });
    }
    
    // Delete associated jobs first (due to foreign key constraint)
    await pool.query('DELETE FROM jobs WHERE user_id = ?', [userToDelete.id]);
    
    // Delete the user
    await pool.query('DELETE FROM users WHERE email = ?', [decodedEmail]);
    
    res.json({ msg: 'User and associated data deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    console.error('Error details:', {
      message: err.message,
      stack: err.stack,
      code: err.code
    });
    res.status(500).json({ msg: 'Server error: ' + err.message });
  }
});

// Get user details by email
app.get('/api/users/:email', auth, async (req, res) => {
  try {
    const { email } = req.params;
    const decodedEmail = decodeURIComponent(email);
    
    // Get current user's email if not in token
    let currentUserEmail = req.user.email;
    if (!currentUserEmail) {
      const [currentUsers] = await pool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
      if (currentUsers.length > 0) {
        currentUserEmail = currentUsers[0].email;
      } else {
        return res.status(401).json({ msg: 'User not found' });
      }
    }
    
    console.log('Get user request:', { 
      requestedEmail: decodedEmail, 
      currentUser: currentUserEmail, 
      currentUserRole: req.user.role 
    });
    
    // Check if user exists
    const [users] = await pool.query('SELECT id, name, email, role, created_at FROM users WHERE email = ?', [decodedEmail]);
    if (users.length === 0) return res.status(404).json({ msg: 'User not found' });
    
    const user = users[0];
    
    // Allow access if: user is viewing their own details OR user is admin/company
    if (currentUserEmail !== decodedEmail && req.user.role !== 'company') {
      return res.status(403).json({ msg: 'Access denied: You can only view your own details or need company privileges' });
    }
    
    res.json(user);
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ msg: 'Server error: ' + err.message });
  }
});

// Update user details by email
app.put('/api/users/:email', auth, async (req, res) => {
  try {
    const { email } = req.params;
    const decodedEmail = decodeURIComponent(email);
    const { name, role } = req.body;
    
    // Get current user's email if not in token
    let currentUserEmail = req.user.email;
    if (!currentUserEmail) {
      const [currentUsers] = await pool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
      if (currentUsers.length > 0) {
        currentUserEmail = currentUsers[0].email;
      } else {
        return res.status(401).json({ msg: 'User not found' });
      }
    }
    
    console.log('Update user request:', { 
      requestedEmail: decodedEmail, 
      currentUser: currentUserEmail, 
      currentUserRole: req.user.role,
      updateData: { name, role }
    });
    
    // Check if user exists
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [decodedEmail]);
    if (users.length === 0) return res.status(404).json({ msg: 'User not found' });
    
    const userToUpdate = users[0];
    
    // Allow update if: user is updating their own details OR user is admin/company
    if (currentUserEmail !== decodedEmail && req.user.role !== 'company') {
      return res.status(403).json({ msg: 'Access denied: You can only update your own details or need company privileges' });
    }
    
    // Prepare update fields
    const updateFields = [];
    const updateValues = [];
    
    if (name !== undefined && name.trim() !== '') {
      updateFields.push('name = ?');
      updateValues.push(name.trim());
    }
    
    if (role !== undefined && role.trim() !== '') {
      updateFields.push('role = ?');
      updateValues.push(role.trim());
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({ msg: 'No fields to update' });
    }
    
    // Add email to the end for WHERE clause
    updateValues.push(decodedEmail);
    
    // Update the user
    const query = `UPDATE users SET ${updateFields.join(', ')} WHERE email = ?`;
    await pool.query(query, updateValues);
    
    res.json({ msg: 'User updated successfully' });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ msg: 'Server error: ' + err.message });
  }
});

app.get('/', (req, res) => {
  res.send('Job Board API Running (MySQL)');
});

// Test endpoint to check JWT token
app.get('/api/test-token', auth, (req, res) => {
  res.json({ 
    message: 'Token is valid',
    user: req.user,
    hasEmail: !!req.user.email,
    hasRole: !!req.user.role
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
