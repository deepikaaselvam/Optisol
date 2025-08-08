import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';

// Auth context for user state
const AuthContext = createContext();
function useAuth() { return useContext(AuthContext); }

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const u = localStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');

  const login = (user, token) => {
    setUser(user);
    setToken(token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', token);
  };
  const logout = () => {
    setUser(null);
    setToken('');
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };
  return <AuthContext.Provider value={{ user, token, login, logout }}>{children}</AuthContext.Provider>;
}

function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'jobseeker' });
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  const handleChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setMsg('');
    if (!form.name || !form.email || !form.password) {
      setMsg('All fields are required.');
      return;
    }
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (res.ok) {
        setMsg('Registration successful! Redirecting to login...');
        setTimeout(() => navigate('/login'), 1500);
      } else {
        setMsg(data.msg || 'Registration failed.');
      }
    } catch {
      setMsg('Server error.');
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: 'auto' }}>
      <h2>Register</h2>
      <form onSubmit={handleSubmit}>
        <input className="form-control mb-2" name="name" placeholder="Name" value={form.name} onChange={handleChange} />
        <input className="form-control mb-2" name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} />
        <input className="form-control mb-2" name="password" type="password" placeholder="Password" value={form.password} onChange={handleChange} />
        <select className="form-control mb-2" name="role" value={form.role} onChange={handleChange}>
          <option value="jobseeker">Job Seeker</option>
          <option value="company">Company</option>
        </select>
        <button className="btn btn-primary w-100" type="submit">Register</button>
      </form>
      {msg && <div className="mt-2 text-danger">{msg}</div>}
    </div>
  );
}

function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setMsg('');
    if (!form.email || !form.password) {
      setMsg('All fields are required.');
      return;
    }
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (res.ok && data.token) {
        login(data.user, data.token);
        setMsg('Login successful!');
        setTimeout(() => {
          if (data.user.role === 'company') navigate('/post-job');
          else navigate('/');
        }, 1000);
      } else {
        setMsg(data.msg || 'Login failed.');
      }
    } catch {
      setMsg('Server error.');
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: 'auto' }}>
      <h2>Login</h2>
      <form onSubmit={handleSubmit}>
        <input className="form-control mb-2" name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} />
        <input className="form-control mb-2" name="password" type="password" placeholder="Password" value={form.password} onChange={handleChange} />
        <button className="btn btn-success w-100" type="submit">Login</button>
      </form>
      {msg && <div className="mt-2 text-danger">{msg}</div>}
    </div>
  );
}

function PostJob() {
  const { user, token } = useAuth();
  const [form, setForm] = useState({ title: '', company: '', location: '', salary: '', description: '' });
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || user.role !== 'company') navigate('/login');
  }, [user, navigate]);

  const handleChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setMsg('');
    if (!form.title || !form.company || !form.location || !form.description) {
      setMsg('All fields except salary are required.');
      return;
    }
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (res.ok) {
        setMsg('Job posted!');
        setForm({ title: '', company: '', location: '', salary: '', description: '' });
      } else {
        setMsg(data.msg || 'Failed to post job.');
      }
    } catch {
      setMsg('Server error.');
    }
  };

  return (
    <div style={{ maxWidth: 500, margin: 'auto' }}>
      <h2>Post Job</h2>
      <form onSubmit={handleSubmit}>
        <input className="form-control mb-2" name="title" placeholder="Title" value={form.title} onChange={handleChange} />
        <input className="form-control mb-2" name="company" placeholder="Company" value={form.company} onChange={handleChange} />
        <input className="form-control mb-2" name="location" placeholder="Location" value={form.location} onChange={handleChange} />
        <input className="form-control mb-2" name="salary" type="number" placeholder="Salary" value={form.salary} onChange={handleChange} />
        <textarea className="form-control mb-2" name="description" placeholder="Description" value={form.description} onChange={handleChange} />
        <button 
          className="btn w-100" 
          type="submit"
          style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            border: 'none',
            borderRadius: '25px',
            padding: '15px 30px',
            fontSize: '18px',
            fontWeight: '600',
            color: 'white',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            boxShadow: '0 8px 25px rgba(102, 126, 234, 0.3)',
            transition: 'all 0.3s ease',
            cursor: 'pointer',
            position: 'relative',
            overflow: 'hidden'
          }}
          onMouseEnter={(e) => {
            e.target.style.transform = 'translateY(-2px)';
            e.target.style.boxShadow = '0 12px 35px rgba(102, 126, 234, 0.4)';
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = '0 8px 25px rgba(102, 126, 234, 0.3)';
          }}
        >
          🚀 Post Job
        </button>
      </form>
      {msg && <div className="mt-2 text-danger">{msg}</div>}
    </div>
  );
}

function ViewApplicants() {
  const { user, token } = useAuth();
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || user.role !== 'company') navigate('/login');
  }, [user, navigate]);

  // TODO: Fetch applicants for jobs posted by this company
  // For now, just a stub
  return (
    <div style={{ maxWidth: 600, margin: 'auto' }}>
      <h2>View Applicants</h2>
      <div className="alert alert-info">Applicant listing coming soon.</div>
    </div>
  );
}

function DeleteUser() {
  const { user, token, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) navigate('/login');
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    
    if (!email) {
      setMsg('Please enter an email address.');
      return;
    }

    // Confirm deletion
    if (!window.confirm(`Are you sure you want to delete the user with email: ${email}? This action cannot be undone.`)) {
      return;
    }

    try {
      // Encode the email for the URL
      const encodedEmail = encodeURIComponent(email);
      const res = await fetch(`/api/users/${encodedEmail}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        }
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setMsg('User deleted successfully!');
        setEmail('');
        
        // If user deleted their own account, log them out
        if (user.email === email) {
          setTimeout(() => {
            logout();
            navigate('/login');
          }, 2000);
        }
      } else {
        setMsg(data.msg || 'Failed to delete user.');
      }
    } catch (err) {
      console.error('Delete user error:', err);
      setMsg('Server error.');
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: 'auto' }}>
      <h2>Delete User</h2>
      <form onSubmit={handleSubmit}>
        <input 
          className="form-control mb-2" 
          type="email" 
          placeholder="Enter email to delete" 
          value={email} 
          onChange={(e) => setEmail(e.target.value)} 
        />
        <button className="btn btn-danger w-100" type="submit">
          Delete User
        </button>
      </form>
      {msg && <div className="mt-2 text-danger">{msg}</div>}
      <div className="mt-3">
        <small className="text-muted">
          Note: You can only delete your own account or need company privileges to delete other users.
        </small>
      </div>
    </div>
  );
}

function ViewUser() {
  const { user, token } = useAuth();
  const [email, setEmail] = useState('');
  const [userData, setUserData] = useState(null);
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) navigate('/login');
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setUserData(null);
    
    if (!email) {
      setMsg('Please enter an email address.');
      return;
    }

    try {
      const encodedEmail = encodeURIComponent(email);
      const res = await fetch(`/api/users/${encodedEmail}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        }
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setUserData(data);
        setMsg('');
      } else {
        setMsg(data.msg || 'Failed to fetch user details.');
      }
    } catch (err) {
      console.error('View user error:', err);
      setMsg('Server error.');
    }
  };

  return (
    <div style={{ maxWidth: 500, margin: 'auto' }}>
      <h2>View User Details</h2>
      <form onSubmit={handleSubmit}>
        <input 
          className="form-control mb-2" 
          type="email" 
          placeholder="Enter email to view details" 
          value={email} 
          onChange={(e) => setEmail(e.target.value)} 
        />
        <button className="btn btn-primary w-100" type="submit">
          View User
        </button>
      </form>
      {msg && <div className="mt-2 text-danger">{msg}</div>}
      {userData && (
        <div className="mt-3">
          <h3>User Details</h3>
          <div className="card">
            <div className="card-body">
              <p><strong>ID:</strong> {userData.id}</p>
              <p><strong>Name:</strong> {userData.name}</p>
              <p><strong>Email:</strong> {userData.email}</p>
              <p><strong>Role:</strong> {userData.role}</p>
              <p><strong>Created:</strong> {new Date(userData.created_at).toLocaleString()}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UpdateUser() {
  const { user, token } = useAuth();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) navigate('/login');
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    
    if (!email) {
      setMsg('Please enter an email address.');
      return;
    }

    if (!name && !role) {
      setMsg('Please enter at least one field to update.');
      return;
    }

    try {
      const encodedEmail = encodeURIComponent(email);
      const updateData = {};
      if (name) updateData.name = name;
      if (role) updateData.role = role;

      const res = await fetch(`/api/users/${encodedEmail}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify(updateData)
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setMsg('User updated successfully!');
        setEmail('');
        setName('');
        setRole('');
      } else {
        setMsg(data.msg || 'Failed to update user.');
      }
    } catch (err) {
      console.error('Update user error:', err);
      setMsg('Server error.');
    }
  };

  return (
    <div style={{ maxWidth: 500, margin: 'auto' }}>
      <h2>Update User Details</h2>
      <form onSubmit={handleSubmit}>
        <input 
          className="form-control mb-2" 
          type="email" 
          placeholder="Enter email to update" 
          value={email} 
          onChange={(e) => setEmail(e.target.value)} 
        />
        <input 
          className="form-control mb-2" 
          type="text" 
          placeholder="New name (optional)" 
          value={name} 
          onChange={(e) => setName(e.target.value)} 
        />
        <select 
          className="form-control mb-2" 
          value={role} 
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">Select new role (optional)</option>
          <option value="jobseeker">Job Seeker</option>
          <option value="company">Company</option>
        </select>
        <button className="btn btn-warning w-100" type="submit">
          Update User
        </button>
      </form>
      {msg && <div className="mt-2 text-danger">{msg}</div>}
      <div className="mt-3">
        <small className="text-muted">
          Note: You can only update your own details or need company privileges to update other users.
        </small>
      </div>
    </div>
  );
}

function App() {
  const { user, logout, token } = useAuth();
  
  // Test function to check JWT token
  const testToken = async () => {
    try {
      const res = await fetch('/api/test-token', {
        headers: {
          'x-auth-token': token
        }
      });
      const data = await res.json();
      console.log('Token test result:', data);
      alert(`Token test: ${data.message}\nUser: ${JSON.stringify(data.user)}`);
    } catch (err) {
      console.error('Token test error:', err);
      alert('Token test failed: ' + err.message);
    }
  };

  return (
    <Router>
      <nav style={{ padding: 10 }}>
        <Link to="/register" style={{ margin: 5 }}>Register</Link>
        <Link to="/login" style={{ margin: 5 }}>Login</Link>
        {user && user.role === 'company' && <>
          <Link to="/post-job" style={{ margin: 5 }}>Post Job</Link>
          <Link to="/view-applicants" style={{ margin: 5 }}>View Applicants</Link>
        </>}
        {user && <>
          <Link to="/view-user" style={{ margin: 5 }}>View User</Link>
          <Link to="/update-user" style={{ margin: 5 }}>Update User</Link>
          <Link to="/delete-user" style={{ margin: 5 }}>Delete User</Link>
        </>}
        {user && <span style={{ margin: 5 }}>Hello, {user.name} ({user.role}) <button className="btn btn-link btn-sm" onClick={logout}>Logout</button></span>}
        {user && <button className="btn btn-sm btn-outline-info" onClick={testToken} style={{ margin: 5 }}>Test Token</button>}
      </nav>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/post-job" element={<PostJob />} />
        <Route path="/view-applicants" element={<ViewApplicants />} />
        <Route path="/view-user" element={<ViewUser />} />
        <Route path="/update-user" element={<UpdateUser />} />
        <Route path="/delete-user" element={<DeleteUser />} />
        <Route path="/" element={<div>Welcome to the Job Board Platform</div>} />
      </Routes>
    </Router>
  );
}

export default function RootApp() {
  return <AuthProvider><App /></AuthProvider>;
}
